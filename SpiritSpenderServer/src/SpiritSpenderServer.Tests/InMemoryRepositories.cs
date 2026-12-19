namespace SpiritSpenderServer.Tests;

using System.Collections.Concurrent;
using SpiritSpenderServer.Persistence.Positions;
using SpiritSpenderServer.Persistence.SpiritDispenserSettings;
using SpiritSpenderServer.Persistence.StatusLampSettings;

public class InMemoryPositions : IShotGlassPositionSettingRepository
{
    private readonly ConcurrentDictionary<int, ShotGlassPositionSetting> _items = new();

    public Task CreateAsync(ShotGlassPositionSetting setting)
    {
        _items[setting.Number] = setting;
        return Task.CompletedTask;
    }

    public Task<bool> DeleteAsync(int positionNumber) => Task.FromResult(_items.TryRemove(positionNumber, out _));

    public Task<IEnumerable<ShotGlassPositionSetting>> GetAllSettingsAsync()
        => Task.FromResult<IEnumerable<ShotGlassPositionSetting>>(_items.Values.OrderBy(i => i.Number).ToList());

    public Task<ShotGlassPositionSetting> GetSettingAsync(int positionNumber) => Task.FromResult(_items.GetValueOrDefault(positionNumber)!);

    public Task<long> GetCountAsync() => Task.FromResult((long)_items.Count);

    public Task<bool> UpdateAsync(ShotGlassPositionSetting setting) => Change(setting.Number, _ => _items[setting.Number] = setting);

    public Task<bool> UpdatePositionAsync(int positionNumber, Position position) => Change(positionNumber, i => i.Position = position);

    public Task<bool> UpdateQuantityAsync(int positionNumber, Quantity quantity) => Change(positionNumber, i => i.Quantity = quantity);

    public Task<bool> ClearQuantityAsync()
    {
        foreach (var item in _items.Values)
        {
            item.Quantity = Quantity.Empty;
        }

        return Task.FromResult(true);
    }

    private Task<bool> Change(int number, Action<ShotGlassPositionSetting> change)
    {
        if (!_items.TryGetValue(number, out var item))
            return Task.FromResult(false);

        change(item);
        return Task.FromResult(true);
    }
}

public class InMemoryDispenserSettings : ISpiritDispenserSettingRepository
{
    private readonly ConcurrentDictionary<string, SpiritDispenserSetting> _items = new();

    public Task<IEnumerable<SpiritDispenserSetting>> GetAllSpiritDispenserSettings()
        => Task.FromResult<IEnumerable<SpiritDispenserSetting>>(_items.Values.ToList());

    public Task<SpiritDispenserSetting> GetSpiritDispenserSetting(string name) => Task.FromResult(_items.GetValueOrDefault(name)!);

    public Task Create(SpiritDispenserSetting setting) => Update(setting);

    public Task<bool> Update(SpiritDispenserSetting setting)
    {
        _items[setting.Name!] = setting;
        return Task.FromResult(true);
    }

    public Task<bool> Delete(string name) => Task.FromResult(_items.TryRemove(name, out _));
}

public class InMemoryLampSettings : IStatusLampSettingRepository
{
    private readonly ConcurrentDictionary<string, StatusLampSetting> _items = new();

    public Task<IEnumerable<StatusLampSetting>> GetStatusLampSettings()
        => Task.FromResult<IEnumerable<StatusLampSetting>>(_items.Values.ToList());

    public Task<StatusLampSetting> GetStatusLampSetting(string name) => Task.FromResult(_items.GetValueOrDefault(name)!);

    public Task Create(StatusLampSetting setting) => Update(setting);

    public Task<bool> Update(StatusLampSetting setting)
    {
        _items[setting.Name!] = setting;
        return Task.FromResult(true);
    }

    public Task<bool> Delete(string name) => Task.FromResult(_items.TryRemove(name, out _));
}
