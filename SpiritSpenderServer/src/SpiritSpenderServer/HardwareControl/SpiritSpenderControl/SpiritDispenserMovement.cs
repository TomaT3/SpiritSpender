namespace SpiritSpenderServer.HardwareControl.SpiritSpenderControl;

using UnitsNet;

/// <param name="Position">The position reached last.</param>
/// <param name="Target">The position it is driving to, the same as <paramref name="Position"/> if it stands still.</param>
/// <param name="DrivingTime">How long the whole way to the target takes.</param>
public record SpiritDispenserMovement(SpiritDispenserPosition Position, SpiritDispenserPosition Target, Duration DrivingTime)
{
    public static SpiritDispenserMovement Unknown { get; } = StandingAt(SpiritDispenserPosition.Undefined);

    public static SpiritDispenserMovement StandingAt(SpiritDispenserPosition position) => new(position, position, Duration.Zero);
}
