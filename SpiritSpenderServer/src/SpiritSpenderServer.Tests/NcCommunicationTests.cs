namespace SpiritSpenderServer.Tests;

using System.Globalization;
using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.Interface.NcCommunication;
using SpiritSpenderServer.NC_Communication;
using SpiritSpenderServer.NC_Communication.AxisConfigurations;
using SpiritSpenderServer.Simulation.HardwareControlMock;
using UnitsNet;

public class NcCommunicationTests
{
    private readonly FakeSerial _serial = new();
    private readonly NcCommunication _nc;

    public NcCommunicationTests()
        => _nc = new NcCommunication(_serial, new XAxisConfiguration(), new YAxisConfiguration(), new EmergencyStop(new GpioPinFactoryMock()));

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
        _serial.Receive("<Idle|MPos:82.700,2.000,0.000|FS:0,0>\r");

        // DriveTo blocks until the target is reported, so a regression must not hang the test run
        await Task.Run(() => _nc.DriveTo(Target(82.7, 2))).WaitAsync(TimeSpan.FromSeconds(5));

        Assert.Equal("G0 X82.7 Y2", _serial.Written.Single().TrimEnd());
    }

    [Fact]
    public async Task Recognizes_the_target_in_another_unit()
    {
        _serial.Receive("<Idle|MPos:80.000,20.000,0.000|FS:0,0>\r");

        await Task.Run(() => _nc.DriveTo(new[]
        {
            new AxisPosition("X", Length.FromCentimeters(8)),
            new AxisPosition("Y", Length.FromCentimeters(2)),
        })).WaitAsync(TimeSpan.FromSeconds(5));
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

    private static AxisPosition[] Target(double x, double y)
        => new[] { new AxisPosition("X", Length.FromMillimeters(x)), new AxisPosition("Y", Length.FromMillimeters(y)) };

    private sealed class FakeSerial : ISerialCommunication
    {
        public event Action<string>? MessageReceived;

        public List<string> Written { get; } = new();

        public Task StartAsync() => Task.CompletedTask;

        public void Write(string text) => Written.Add(text);

        public void Receive(string message) => MessageReceived?.Invoke(message);
    }
}
