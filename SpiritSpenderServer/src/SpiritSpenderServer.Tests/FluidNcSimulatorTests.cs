namespace SpiritSpenderServer.Tests;

using System.Threading.Channels;
using SpiritSpenderServer.Simulation.FluidNc;

public sealed class FluidNcSimulatorTests : IAsyncLifetime
{
    private readonly FluidNcSimulator _simulator = new(new FluidNcSimulatorOptions { SpeedFactor = 20 });
    private readonly Channel<string> _messages = Channel.CreateUnbounded<string>();

    public Task InitializeAsync()
    {
        _simulator.MessageReceived += message => _messages.Writer.TryWrite(message.TrimEnd('\r'));
        return _simulator.StartAsync();
    }

    public Task DisposeAsync()
    {
        _simulator.Dispose();
        return Task.CompletedTask;
    }

    [Fact]
    public async Task Refuses_to_move_before_homing()
    {
        _simulator.Write("G0 X10\n");

        await ExpectAsync("error:9");
    }

    [Fact]
    public async Task Reports_movement_and_target_position()
    {
        _simulator.Write("$Report/Interval=5\n$H\n");
        await ExpectAsync("<Idle|MPos:0.000,0.000,0.000|FS:0,0>");

        _simulator.Write("G0 X82.7 Y2\r\n");

        Assert.Contains(await ExpectAsync("<Idle|MPos:82.700,2.000,0.000|FS:0,0>"), m => m.StartsWith("<Run|"));
    }

    [Fact]
    public async Task Moving_beyond_the_soft_limit_raises_an_alarm()
    {
        _simulator.Write("$H\nG0 X248.2\n");

        await ExpectAsync("ALARM:2");
    }

    [Fact]
    public async Task After_a_limit_alarm_only_a_reset_makes_homing_possible()
    {
        _simulator.Write("$H\nG0 X248.2\n");
        await ExpectAsync("[MSG:INFO: Reset to continue]");

        _simulator.Write("$H\n");
        _simulator.Write("\x18");
        Assert.DoesNotContain(await ExpectAsync("<Alarm|MPos:0.000,0.000,0.000|FS:0,0>"), m => m.StartsWith("<Home|"));

        _simulator.Write("$H\n");
        await ExpectAsync("<Idle|MPos:0.000,0.000,0.000|FS:0,0>");
    }

    [Fact]
    public async Task Soft_reset_aborts_the_movement_and_discards_queued_commands()
    {
        _simulator.Write("$H\n");
        await ExpectAsync("<Idle|MPos:0.000,0.000,0.000|FS:0,0>");
        _simulator.Write("$Report/Interval=5\nG0 X248\nG0 X0\n");
        await ExpectAsync("<Run|MPos:0.000,0.000,0.000|FS:0,0>");

        _simulator.Write("\x18");

        await ExpectAsync("ALARM:3");
        Assert.DoesNotContain(await ExpectAsync("Grbl 3.6 [FluidNC v3.6.6 (simulated) '$' for help]"), m => m.StartsWith("<Run|"));
    }

    private async Task<List<string>> ExpectAsync(string expected)
    {
        using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(5));
        var received = new List<string>();
        do
        {
            received.Add(await _messages.Reader.ReadAsync(timeout.Token));
        }
        while (received[^1] != expected);

        return received;
    }
}
