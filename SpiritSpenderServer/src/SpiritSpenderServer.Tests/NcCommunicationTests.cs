namespace SpiritSpenderServer.Tests;

using System.Collections.Concurrent;
using System.Diagnostics;
using System.Globalization;
using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.Interface.NcCommunication;
using SpiritSpenderServer.NC_Communication;
using SpiritSpenderServer.NC_Communication.AxisConfigurations;
using UnitsNet;

public class NcCommunicationTests
{
    private const string SoftReset = "\x18";
    private static readonly TimeSpan TestTimeout = TimeSpan.FromSeconds(20);
    private FakeSerial _serial = null!;
    private FakeEmergencyStop _emergencyStop = null!;
    private NcCommunication _nc = null!;
    private Status _status;

    // Longer than the tests wait, so that on a slow machine a movement isn't stopped by its timeout
    // before the test has triggered the alarm or the emergency stop
    public NcCommunicationTests() => Connect(driveTimeout: TestTimeout * 2);

    private void Connect(TimeSpan driveTimeout)
    {
        _serial = new FakeSerial();
        _emergencyStop = new FakeEmergencyStop();
        _nc = new NcCommunication(_serial, new XAxisConfiguration(), new YAxisConfiguration(), _emergencyStop)
        {
            DriveTimeout = driveTimeout
        };
        _nc.InitAsync().GetAwaiter().GetResult();
        _nc.GetStatusObservable().Subscribe(status => _status = status);
    }

    [Theory]
    [InlineData("<Run|MPos:8.752,12.500,0.000|FS:307,0|WCO:0.000,0.000,0.000>\r", NcState.Run)]
    [InlineData("<Idle|MPos:8.752,12.500,0.000|FS:0,0>\r", NcState.Idle)]
    [InlineData("<Alarm|MPos:8.752,12.500,0.000|FS:0,0>\r", NcState.Alarm)]
    [InlineData("<Home|MPos:8.752,12.500,0.000|FS:0,0>\r", NcState.Home)]
    public void Reads_state_and_position_from_a_report(string report, NcState state)
    {
        _serial.Receive(report);

        Assert.Equal(state, _nc.CurrentState);
        Assert.Equal(8.752, _nc.CurrentAxisPosition.X.Millimeters, precision: 6);
        Assert.Equal(12.5, _nc.CurrentAxisPosition.Y.Millimeters, precision: 6);
    }

    [Fact]
    public async Task Sends_a_fast_positioning_command()
    {
        Home();
        _serial.Receive("<Idle|MPos:82.700,2.000,0.000|FS:0,0>\r");

        Assert.True(await DriveToAsync(Target(82.7, 2)));

        Assert.Equal("G0 X82.7 Y2", _serial.Written.Last().TrimEnd());
    }

    [Fact]
    public async Task Recognizes_the_target_in_another_unit()
    {
        Home();
        _serial.Receive("<Idle|MPos:80.000,20.000,0.000|FS:0,0>\r");

        Assert.True(await DriveToAsync(new[]
        {
            new AxisPosition("X", Length.FromCentimeters(8)),
            new AxisPosition("Y", Length.FromCentimeters(2)),
        }));
    }

    [Theory]
    [InlineData("10.000,10.020", true)]
    [InlineData("10.010,10.000", true)]
    [InlineData("10.020,10.000", false)]
    [InlineData("10.000,10.040", false)]
    public async Task Accepts_a_deviation_of_one_motor_step(string reported, bool isReached)
    {
        Connect(driveTimeout: TimeSpan.FromMilliseconds(500));
        Home();
        _serial.Receive($"<Idle|MPos:{reported},0.000|FS:0,0>\r");

        Assert.Equal(isReached, await DriveToAsync(Target(10, 10.01)));
    }

    [Fact]
    public async Task Timeout_stops_the_axes_and_requires_homing()
    {
        Connect(driveTimeout: TimeSpan.FromMilliseconds(500));
        Home();

        Assert.False(await DriveToAsync(Target(10, 10)));

        Assert.Equal(SoftReset, _serial.Written.Last());
        Assert.Equal(Status.NotReady, _status);
    }

    [Theory]
    [InlineData("<Alarm|MPos:5.000,0.000,0.000|FS:0,0>\r")]
    [InlineData("ALARM:1\r")]
    public async Task Alarm_aborts_the_movement(string message)
    {
        Home();
        var drive = DriveToAsync(Target(10, 10));
        await WaitUntilWrittenAsync("G0");

        _serial.Receive(message);

        Assert.False(await drive);
        Assert.Equal(Status.Error, _status);
        Assert.DoesNotContain(SoftReset, _serial.Written); // so it was not the timeout
    }

    [Fact]
    public async Task Emergency_stop_resets_the_controller_and_aborts_the_movement()
    {
        Home();
        var drive = DriveToAsync(Target(10, 10));
        await WaitUntilWrittenAsync("G0");

        _emergencyStop.SetEmergencyStop(true);
        Assert.Equal(SoftReset, _serial.Written.Last());
        _serial.Receive("<Idle|MPos:10.000,10.000,0.000|FS:0,0>\r");

        Assert.False(await drive);
    }

    [Fact]
    public async Task Status_after_an_emergency_stop_survives_reports_until_homing()
    {
        Home();
        Assert.Equal(Status.Ready, _status);

        _emergencyStop.SetEmergencyStop(true);
        _serial.Receive("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\r");
        Assert.Equal(Status.Error, _status);

        _emergencyStop.SetEmergencyStop(false);
        _serial.Receive("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\r");
        Assert.Equal(Status.NotReady, _status);
        Assert.False(await DriveToAsync(Target(0, 0)));

        Home();
        Assert.Equal(Status.Ready, _status);
    }

    [Fact]
    public void Sends_no_commands_while_the_emergency_stop_is_pressed()
    {
        _emergencyStop.SetEmergencyStop(true);
        _serial.Written.Clear();

        _nc.SendCommand("G0 X10");
        _nc.ReferenceAxis("X");

        Assert.Empty(_serial.Written);
    }

    [Fact]
    public void Both_axes_have_to_be_homed()
    {
        Home("$HX");
        Assert.Equal(Status.NotReady, _status);

        Home("$HY");
        Assert.Equal(Status.Ready, _status);
    }

    [Fact]
    public void Alarm_report_sent_before_homing_started_does_not_abort_it()
    {
        _nc.ReferenceAllAxis();
        _serial.Receive("<Alarm|MPos:0.000,0.000,0.000|FS:0,0>\r");
        _serial.Receive("<Home|MPos:0.000,0.000,0.000|FS:0,0>\r");
        _serial.Receive("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\r");

        Assert.Equal(Status.Ready, _status);
    }

    [Fact]
    public void Failed_homing_does_not_count()
    {
        _nc.ReferenceAllAxis();
        _serial.Receive("<Home|MPos:0.000,0.000,0.000|FS:0,0>\r");
        _serial.Receive("<Alarm|MPos:0.000,0.000,0.000|FS:0,0>\r");
        _serial.Receive("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\r"); // unlocked with $X

        Assert.Equal(Status.NotReady, _status);
    }

    [Fact]
    public void Uses_a_decimal_point_on_a_german_system()
    {
        var culture = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("de-DE");
        try
        {
            _serial.Receive("<Idle|MPos:8.752,12.500,0.000|FS:0,0>\r");

            Assert.Equal(8.752, _nc.CurrentAxisPosition.X.Millimeters, precision: 6);
            Assert.Equal("G0 X82.7 Y2", NcCommandCreator.FastPositioning(Target(82.7, 2)));
        }
        finally
        {
            CultureInfo.CurrentCulture = culture;
        }
    }

    private void Home(string command = "$H")
    {
        _nc.SendCommand(command);
        _serial.Receive("<Home|MPos:0.000,0.000,0.000|FS:0,0>\r");
        _serial.Receive("<Idle|MPos:0.000,0.000,0.000|FS:0,0>\r");
    }

    // DriveTo blocks, so a regression must not hang the test run
    private Task<bool> DriveToAsync(AxisPosition[] target)
        => Task.Run(() => _nc.DriveTo(target)).WaitAsync(TestTimeout);

    private async Task WaitUntilWrittenAsync(string command)
    {
        var waiting = Stopwatch.StartNew();
        while (!_serial.Written.Last().StartsWith(command))
        {
            Assert.True(waiting.Elapsed < TestTimeout, $"{command} is not the last command sent: {string.Join(", ", _serial.Written)}");
            await Task.Delay(5);
        }
    }

    private static AxisPosition[] Target(double x, double y)
        => new[] { new AxisPosition("X", Length.FromMillimeters(x)), new AxisPosition("Y", Length.FromMillimeters(y)) };

    private sealed class FakeSerial : ISerialCommunication
    {
        public event Action<string>? MessageReceived;

        public ConcurrentQueue<string> Written { get; } = new();

        public Task StartAsync() => Task.CompletedTask;

        public void Write(string text) => Written.Enqueue(text);

        public void Receive(string message) => MessageReceived?.Invoke(message);
    }

    /// <summary>Without the debounce time of the real one.</summary>
    private sealed class FakeEmergencyStop : IEmergencyStop
    {
        public event Action<bool>? EmergencyStopPressedChanged;

        public bool EmergencyStopPressed { get; private set; }

        public void SetDebounceTime(int debounceTime)
        {
        }

        public void SetEmergencyStop(bool isEmergencyStopPressed)
        {
            EmergencyStopPressed = isEmergencyStopPressed;
            EmergencyStopPressedChanged?.Invoke(isEmergencyStopPressed);
        }
    }
}
