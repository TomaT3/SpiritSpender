namespace SpiritSpenderServer.API.SignalR.Hubs;

using System.Reactive.Linq;
using Microsoft.AspNetCore.SignalR;
using NC_Communication;
using SpiritSpenderServer.Automatic;
using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.HardwareControl.SpiritSpenderControl;

public class MachineHubInformer
{
    private readonly IHubContext<MachineHub, IMachineHub> _hubContext;

    // Keeps a new client from getting an outdated state after a newer one
    private readonly object _lock = new();
    private MachineStateDto? _lastState;

    public MachineHubInformer(
        IAutomaticMode automaticMode,
        INcCommunication ncCommunication,
        ISpiritDispenserControl spiritDispenserControl,
        IEmergencyStop emergencyStop,
        IHubContext<MachineHub, IMachineHub> hubContext)
    {
        _hubContext = hubContext;

        // All of these also publish when the emergency stop is pressed or released
        Observable.CombineLatest(
                automaticMode.GetStatusObservable(),
                ncCommunication.GetStatusObservable(),
                spiritDispenserControl.GetStatusObservable(),
                spiritDispenserControl.GetMovementObservable(),
                (automatic, axes, dispenser, movement) => new MachineStateDto
                {
                    Automatic = automatic,
                    Axes = axes,
                    Dispenser = dispenser,
                    IsEmergencyStopPressed = emergencyStop.EmergencyStopPressed,
                    AreAxesReferenced = ncCommunication.IsReferenced,
                    DispenserPosition = movement.Position,
                    DispenserTarget = movement.Target,
                    DispenserDrivingTimeInMs = Convert.ToInt32(movement.DrivingTime.Milliseconds)
                })
            .DistinctUntilChanged()
            .Subscribe(SendState);
    }

    private async void SendState(MachineStateDto state)
    {
        Task sending;
        lock (_lock)
        {
            _lastState = state;
            sending = _hubContext.Clients.All.StateChanged(state);
        }

        await sending;
    }

    public Task SendLastStateAsync(IMachineHub client)
    {
        lock (_lock)
        {
            return _lastState == null ? Task.CompletedTask : client.StateChanged(_lastState);
        }
    }
}
