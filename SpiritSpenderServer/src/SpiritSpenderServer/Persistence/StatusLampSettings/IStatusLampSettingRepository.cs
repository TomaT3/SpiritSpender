namespace SpiritSpenderServer.Persistence.StatusLampSettings;

public interface IStatusLampSettingRepository
{
    Task<StatusLampSetting?> GetStatusLampSetting(string name);
    Task Create(StatusLampSetting settings);
    Task<bool> Update(StatusLampSetting settings);
}
