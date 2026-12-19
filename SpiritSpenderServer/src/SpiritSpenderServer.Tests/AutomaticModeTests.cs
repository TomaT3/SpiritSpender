namespace SpiritSpenderServer.Tests;

using System.Device.Gpio;
using Microsoft.Extensions.DependencyInjection;
using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.NC_Communication;
using SpiritSpenderServer.Persistence.Positions;

public sealed class AutomaticModeTests : IDisposable
{
    private readonly SpiritSpenderApp _app = new();
    private int _shots;

    public AutomaticModeTests() => _app.Automatic.OneShotPoured += () => Interlocked.Increment(ref _shots);

    public void Dispose() => _app.Dispose();

    [Fact]
    public async Task Does_not_pour_before_the_reference_drive()
    {
        await _app.Positions.UpdateQuantityAsync(1, Quantity.OneShot);

        await _app.Automatic.ReleaseTheSpiritAsync();

        Assert.Equal(0, _shots);
    }

    [Fact]
    public async Task Pours_single_and_double_shots_and_is_ready_again()
    {
        await _app.ReferenceAsync();
        await _app.Positions.UpdateQuantityAsync(2, Quantity.OneShot);
        await _app.Positions.UpdateQuantityAsync(12, Quantity.DoubleShot);

        await _app.Automatic.ReleaseTheSpiritAsync().WaitAsync(TimeSpan.FromSeconds(20));

        Assert.Equal(3, _shots);
        await _app.WaitForStatusAsync(Status.Ready);
        var position = _app.Services.GetRequiredService<INcCommunication>().CurrentAxisPosition;
        Assert.Equal((237, 139), (position.X.Millimeters, position.Y.Millimeters));
    }

    [Fact]
    public async Task Emergency_stop_switches_the_dispenser_motor_off_and_skips_the_remaining_glasses()
    {
        await _app.ReferenceAsync();
        foreach (var number in Enumerable.Range(1, 12))
        {
            await _app.Positions.UpdateQuantityAsync(number, Quantity.OneShot);
        }

        var pressed = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        _app.EmergencyStop.EmergencyStopPressedChanged += isPressed =>
        {
            if (isPressed) pressed.TrySetResult();
        };
        var pouring = _app.Automatic.ReleaseTheSpiritAsync();
        _app.EmergencyStop.SetEmergencyStop(true);
        await pressed.Task.WaitAsync(TimeSpan.FromSeconds(5));
        await pouring.WaitAsync(TimeSpan.FromSeconds(20));

        Assert.InRange(_shots, 0, 2);
        Assert.Equal(PinValue.Low, _app.Gpio.Pins[SpiritSpenderApp.DispenserForwardPin].Read());
        Assert.Equal(PinValue.Low, _app.Gpio.Pins[SpiritSpenderApp.DispenserBackwardPin].Read());
        await _app.WaitForStatusAsync(Status.Error);
    }
}
