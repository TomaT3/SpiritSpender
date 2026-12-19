namespace SpiritSpenderServer.HardwareControl.SpiritSpenderControl;

using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.Helper;
using SpiritSpenderServer.Interface.HardwareControl;
using SpiritSpenderServer.Persistence.SpiritDispenserSettings;
using System.Reactive.Linq;
using System.Reactive.Subjects;
using UnitsNet;
using UnitsNet.Units;

public class SpiritDispenserControl : ISpiritDispenserControl
{
    private string _name;
    private readonly BehaviorSubject<Status> _currentStatus;
    private readonly BehaviorSubject<SpiritDispenserMovement> _movement = new(SpiritDispenserMovement.Unknown);
    private ISpiritDispenserSettingRepository _spiritDispenserSettingRepository;
    private ILinearMotor _spiritSpenderMotor;
    private IEmergencyStop _emergencyStop;
    private AutoResetEvent _waitHandleSpiritDispenserRefilled = new AutoResetEvent(true);
    private System.Timers.Timer? _spiritDispenserRefilledTimer;
    private CancellationTokenSource _cancelMovementTokensource;

    // Guards token source, position and status, so a movement that ends while the emergency stop is pressed
    // does not overwrite the state set by the emergency stop
    private readonly object _lock = new();

    public SpiritDispenserControl(ISpiritDispenserSettingRepository dispenserSettingRepository, IEmergencyStop emergencyStop, IGpioPinFactory gpioPinFactory)
    {
        _name = "SpiritDispenser";
        (_spiritDispenserSettingRepository, _emergencyStop) = (dispenserSettingRepository, emergencyStop);

        _spiritSpenderMotor = new LinearMotor(forwardGpioPin: 18, backwardGpioPin: 23, gpioPinFactory: gpioPinFactory);

        _currentStatus = new BehaviorSubject<Status>(emergencyStop.EmergencyStopPressed ? Status.Error : Status.NotReady);
        CurrentPosition = SpiritDispenserPosition.Undefined;
        _cancelMovementTokensource = new CancellationTokenSource();
        emergencyStop.EmergencyStopPressedChanged += EmergencyStopPressedChanged;
    }

    public SpiritDispenserSetting SpiritDispenserSetting { get; private set; } = null!;

    public SpiritDispenserPosition CurrentPosition { get; private set; }

    public async Task InitAsync()
    {
        SpiritDispenserSetting = (await _spiritDispenserSettingRepository.GetSpiritDispenserSetting(_name))!;
        if (SpiritDispenserSetting == null)
        {
            SpiritDispenserSetting = new SpiritDispenserSetting
            {
                Name = _name,
                DriveTimeFromBottleChangeToHomePos = new Duration(1.4, DurationUnit.Second),
                DriveTimeFromHomePosToBottleChange = new Duration(2, DurationUnit.Second),
                DriveTimeFromReleaseToHomePosition = new Duration(1, DurationUnit.Second),
                DriveTimeFromHomeToReleasePosition = new Duration(1.5, DurationUnit.Second),
                WaitTimeUntilSpiritIsReleased = new Duration(1.8, DurationUnit.Second),
                WaitTimeUntilSpiritIsRefilled = new Duration(1.5, DurationUnit.Second)
            };

            await _spiritDispenserSettingRepository.Create(SpiritDispenserSetting);
        }
    }

    public IObservable<Status> GetStatusObservable() => _currentStatus.AsObservable();

    public IObservable<SpiritDispenserMovement> GetMovementObservable() => _movement.DistinctUntilChanged();

    public async Task UpdateSettingsAsync(SpiritDispenserSetting setting)
    {
        await _spiritDispenserSettingRepository.Update(setting);
        SpiritDispenserSetting = await _spiritDispenserSettingRepository.GetSpiritDispenserSetting(_name) ?? SpiritDispenserSetting;
    }

    public async Task ReferenceDriveAsync()
    {
        if (!TryStartMovement(out var token))
            return;

        lock (_lock)
        {
            if (token.IsCancellationRequested)
                return;

            CurrentPosition = SpiritDispenserPosition.Undefined;
            _currentStatus.OnNext(Status.NotReady);
        }

        var timeToMoveMotorCompletelyUp = SpiritDispenserSetting.DriveTimeFromReleaseToHomePosition + SpiritDispenserSetting.DriveTimeFromHomePosToBottleChange;
        AnnounceMovement(SpiritDispenserPosition.BottleChange, timeToMoveMotorCompletelyUp, token);
        await _spiritSpenderMotor.DriveForwardAsync(timeToMoveMotorCompletelyUp, token);
        FinishMovement(SpiritDispenserPosition.BottleChange, token);
    }

    public async Task<bool> FillGlas()
    {
        if (!TryStartMovement(out var token))
            return false;

        _waitHandleSpiritDispenserRefilled.WaitOne();

        var isPoured = await PourAsync(token);
        if (isPoured)
            StartRefillTimer(SpiritDispenserSetting.WaitTimeUntilSpiritIsRefilled);
        else
            _waitHandleSpiritDispenserRefilled.Set();

        return isPoured;
    }

    private async Task<bool> PourAsync(CancellationToken token)
    {
        await ReleaseSpirit(token);
        if (CurrentPosition != SpiritDispenserPosition.ReleaseSpirit)
            return false; // aborted or not referenced

        await Convert.ToInt32(SpiritDispenserSetting.WaitTimeUntilSpiritIsReleased.Milliseconds).DelayExceptionFree(token);
        await CloseSpiritSpender(token);
        return !token.IsCancellationRequested;
    }

    public async Task GoToBottleChangePosition()
    {
        if (!TryStartMovement(out var token))
            return;

        if (CurrentPosition == SpiritDispenserPosition.ReleaseSpirit)
            await FromReleaseToHomePosition(token);

        if (CurrentPosition == SpiritDispenserPosition.Home)
            await FromHomeToBottleChangePosition(token);
    }

    public async Task ReleaseSpirit()
    {
        if (TryStartMovement(out var token))
            await ReleaseSpirit(token);
    }

    private async Task ReleaseSpirit(CancellationToken token)
    {
        if (CurrentPosition == SpiritDispenserPosition.BottleChange)
            await FromBottleChangeToHomePosition(token);

        if (CurrentPosition == SpiritDispenserPosition.Home)
            await FromHomeToReleasePosition(token);
    }

    public async Task CloseSpiritSpender()
    {
        if (TryStartMovement(out var token))
            await CloseSpiritSpender(token);
    }

    private async Task CloseSpiritSpender(CancellationToken token)
    {
        if (CurrentPosition == SpiritDispenserPosition.ReleaseSpirit)
            await FromReleaseToHomePosition(token);

        if (CurrentPosition == SpiritDispenserPosition.BottleChange)
            await FromBottleChangeToHomePosition(token);
    }

    private async Task FromHomeToReleasePosition(CancellationToken token)
    {
        AnnounceMovement(SpiritDispenserPosition.ReleaseSpirit, SpiritDispenserSetting.DriveTimeFromHomeToReleasePosition, token);
        await _spiritSpenderMotor.DriveBackwardAsync(SpiritDispenserSetting.DriveTimeFromHomeToReleasePosition, token);
        FinishMovement(SpiritDispenserPosition.ReleaseSpirit, token);
    }

    private async Task FromReleaseToHomePosition(CancellationToken token)
    {
        AnnounceMovement(SpiritDispenserPosition.Home, SpiritDispenserSetting.DriveTimeFromReleaseToHomePosition, token);
        await _spiritSpenderMotor.DriveForwardAsync(SpiritDispenserSetting.DriveTimeFromReleaseToHomePosition, token);
        FinishMovement(SpiritDispenserPosition.Home, token);
    }

    private async Task FromHomeToBottleChangePosition(CancellationToken token)
    {
        AnnounceMovement(SpiritDispenserPosition.BottleChange, SpiritDispenserSetting.DriveTimeFromHomePosToBottleChange, token);
        await _spiritSpenderMotor.DriveForwardAsync(SpiritDispenserSetting.DriveTimeFromHomePosToBottleChange, token);
        FinishMovement(SpiritDispenserPosition.BottleChange, token);
    }

    private async Task FromBottleChangeToHomePosition(CancellationToken token)
    {
        AnnounceMovement(SpiritDispenserPosition.Home, SpiritDispenserSetting.DriveTimeFromBottleChangeToHomePos, token);
        await _spiritSpenderMotor.DriveBackwardAsync(SpiritDispenserSetting.DriveTimeFromBottleChangeToHomePos, token);
        FinishMovement(SpiritDispenserPosition.Home, token);
    }

    /// <summary>The token is cancelled by the emergency stop, so all steps of a movement have to use the same one.</summary>
    private bool TryStartMovement(out CancellationToken token)
    {
        lock (_lock)
        {
            token = _cancelMovementTokensource.Token;
            return !_emergencyStop.EmergencyStopPressed;
        }
    }

    private void AnnounceMovement(SpiritDispenserPosition target, Duration drivingTime, CancellationToken token)
    {
        lock (_lock)
        {
            if (!token.IsCancellationRequested)
                _movement.OnNext(new SpiritDispenserMovement(CurrentPosition, target, drivingTime));
        }
    }

    private void FinishMovement(SpiritDispenserPosition newPosition, CancellationToken token)
    {
        lock (_lock)
        {
            if (token.IsCancellationRequested)
                return; // the emergency stop has already set position and status

            CurrentPosition = newPosition;
            _movement.OnNext(SpiritDispenserMovement.StandingAt(newPosition));
            _currentStatus.OnNext(Status.Ready);
        }
    }

    private void EmergencyStopPressedChanged(bool emergencyStopPressed)
    {
        if (emergencyStopPressed)
        {
            StopMovement();
        }
        else
        {
            lock (_lock)
            {
                if (CurrentPosition == SpiritDispenserPosition.Undefined)
                    _currentStatus.OnNext(Status.NotReady);
            }
        }
    }

    private void StopMovement()
    {
        CancellationTokenSource movement;
        lock (_lock)
        {
            movement = _cancelMovementTokensource;
            _cancelMovementTokensource = new CancellationTokenSource();
            CurrentPosition = SpiritDispenserPosition.Undefined; // requires a new reference drive
            _movement.OnNext(SpiritDispenserMovement.Unknown);
        }

        movement.Cancel();
        _currentStatus.OnNext(Status.Error);
        _waitHandleSpiritDispenserRefilled.Set();
    }

    private void StartRefillTimer(Duration timeToRefill)
    {
        _spiritDispenserRefilledTimer = new System.Timers.Timer(timeToRefill.Milliseconds);
        _spiritDispenserRefilledTimer.AutoReset = false;
        _spiritDispenserRefilledTimer.Elapsed += (s, e) => { _waitHandleSpiritDispenserRefilled.Set(); };

        _spiritDispenserRefilledTimer.Start();
    }
}
