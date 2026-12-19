namespace SpiritSpenderServer.Persistence.SpiritDispenserSettings;

public interface ISpiritDispenserSettingRepository
{
    Task<SpiritDispenserSetting?> GetSpiritDispenserSetting(string name);
    Task Create(SpiritDispenserSetting spiritDispenserSetting);
    Task<bool> Update(SpiritDispenserSetting spiritDispenserSetting);
}
