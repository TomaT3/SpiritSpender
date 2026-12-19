namespace SpiritSpenderServer.Persistence.StatusLampSettings;

using Newtonsoft.Json;
using UnitsNet;

public class StatusLampSetting
{
    [JsonProperty]
    public string? Name { get; set; }

    [JsonProperty]
    public Duration BlinkTimeOn { get; set; }
    [JsonProperty]
    public Duration BlinkTimeOff { get; set; }
}
