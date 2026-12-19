namespace SpiritSpenderServer.API.SignalR;

using SpiritSpenderServer.Persistence.Positions;

public interface IShotGlassPositionsHub
{
    Task SettingsChanged(IEnumerable<ShotGlassPositionSetting> settings);
}
