namespace SpiritSpenderServer.Persistence.StatusLampSettings;

using UnitsNet;

public class StatusLampSettingRepository : IStatusLampSettingRepository
{
    private readonly SpiritSpenderDatabase _database;

    public StatusLampSettingRepository(SpiritSpenderDatabase database) => _database = database;

    public async Task<StatusLampSetting?> GetStatusLampSetting(string name)
        => (await _database.QueryAsync(
            "SELECT Name, BlinkTimeOnSeconds, BlinkTimeOffSeconds FROM StatusLampSettings WHERE Name = $name",
            reader => new StatusLampSetting
            {
                Name = reader.GetString(0),
                BlinkTimeOn = Duration.FromSeconds(reader.GetDouble(1)),
                BlinkTimeOff = Duration.FromSeconds(reader.GetDouble(2)),
            },
            ("$name", name))).SingleOrDefault();

    public Task Create(StatusLampSetting setting)
        => _database.ExecuteAsync(
            "INSERT INTO StatusLampSettings (Name, BlinkTimeOnSeconds, BlinkTimeOffSeconds) VALUES ($name, $on, $off)",
            Parameters(setting));

    public async Task<bool> Update(StatusLampSetting setting)
        => await _database.ExecuteAsync(
            "UPDATE StatusLampSettings SET BlinkTimeOnSeconds = $on, BlinkTimeOffSeconds = $off WHERE Name = $name",
            Parameters(setting)) > 0;

    private static (string, object?)[] Parameters(StatusLampSetting setting) => new (string, object?)[]
    {
        ("$name", setting.Name),
        ("$on", setting.BlinkTimeOn.Seconds),
        ("$off", setting.BlinkTimeOff.Seconds),
    };
}
