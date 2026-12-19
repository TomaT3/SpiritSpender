namespace SpiritSpenderServer.HardwareControl.SpiritSpenderControl;

using SpiritSpenderServer.Persistence.SpiritDispenserSettings;

public interface ISpiritDispenserControl : IComponentWithStatus
{
    SpiritDispenserSetting SpiritDispenserSetting { get; }
    SpiritDispenserPosition CurrentPosition { get; }
    Task InitAsync();
    Task UpdateSettingsAsync(SpiritDispenserSetting setting);
    Task ReferenceDriveAsync();
    Task GoToBottleChangePosition();
    /// <summary>Returns false if the shot was not poured completely.</summary>
    Task<bool> FillGlas();
    Task CloseSpiritSpender();
    Task ReleaseSpirit();

}
