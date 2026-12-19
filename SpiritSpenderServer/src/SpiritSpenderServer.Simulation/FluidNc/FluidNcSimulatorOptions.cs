namespace SpiritSpenderServer.Simulation.FluidNc;

public record SimulatedAxis(string Name, double StepsPerMm, double MaxRateMmPerMin, double MaxTravelMm);

/// <summary>
/// Defaults match "NC (ESP32)/FluidNc/config.yaml".
/// </summary>
public class FluidNcSimulatorOptions
{
    public SimulatedAxis X { get; init; } = new("X", StepsPerMm: 100, MaxRateMmPerMin: 6000, MaxTravelMm: 248.1);
    public SimulatedAxis Y { get; init; } = new("Y", StepsPerMm: 50, MaxRateMmPerMin: 7000, MaxTravelMm: 141.1);

    /// <summary>1 = real time, 10 = ten times faster.</summary>
    public double SpeedFactor { get; init; } = 1;

    public TimeSpan HomingDuration { get; init; } = TimeSpan.FromSeconds(3);
}
