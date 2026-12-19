namespace SpiritSpenderServer.API.SignalR;

using Newtonsoft.Json;
using Newtonsoft.Json.Converters;
using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.HardwareControl.SpiritSpenderControl;

public interface IMachineHub
{
    Task StateChanged(MachineStateDto state);
}

/// <summary>Everything besides the axis position that is needed to show what the machine is doing.</summary>
public record MachineStateDto
{
    [JsonConverter(typeof(StringEnumConverter))]
    public Status Automatic { get; init; }

    [JsonConverter(typeof(StringEnumConverter))]
    public Status Axes { get; init; }

    [JsonConverter(typeof(StringEnumConverter))]
    public Status Dispenser { get; init; }

    public bool IsEmergencyStopPressed { get; init; }

    public bool AreAxesReferenced { get; init; }

    /// <summary>The position reached last.</summary>
    [JsonConverter(typeof(StringEnumConverter))]
    public SpiritDispenserPosition DispenserPosition { get; init; }

    /// <summary>Differs from the position while the dispenser is moving.</summary>
    [JsonConverter(typeof(StringEnumConverter))]
    public SpiritDispenserPosition DispenserTarget { get; init; }

    public int DispenserDrivingTimeInMs { get; init; }
}
