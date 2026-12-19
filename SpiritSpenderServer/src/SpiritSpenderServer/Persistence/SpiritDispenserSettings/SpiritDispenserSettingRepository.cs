namespace SpiritSpenderServer.Persistence.SpiritDispenserSettings;

using UnitsNet;

public class SpiritDispenserSettingRepository : ISpiritDispenserSettingRepository
{
    private readonly SpiritSpenderDatabase _database;

    public SpiritDispenserSettingRepository(SpiritSpenderDatabase database) => _database = database;

    public async Task<SpiritDispenserSetting?> GetSpiritDispenserSetting(string name)
        => (await _database.QueryAsync(
            """
            SELECT Name,
                   DriveTimeFromBottleChangeToHomePosSeconds,
                   DriveTimeFromHomePosToBottleChangeSeconds,
                   DriveTimeFromHomeToReleasePositionSeconds,
                   DriveTimeFromReleaseToHomePositionSeconds,
                   WaitTimeUntilSpiritIsReleasedSeconds,
                   WaitTimeUntilSpiritIsRefilledSeconds
            FROM SpiritDispenserSettings WHERE Name = $name
            """,
            reader => new SpiritDispenserSetting
            {
                Name = reader.GetString(0),
                DriveTimeFromBottleChangeToHomePos = Duration.FromSeconds(reader.GetDouble(1)),
                DriveTimeFromHomePosToBottleChange = Duration.FromSeconds(reader.GetDouble(2)),
                DriveTimeFromHomeToReleasePosition = Duration.FromSeconds(reader.GetDouble(3)),
                DriveTimeFromReleaseToHomePosition = Duration.FromSeconds(reader.GetDouble(4)),
                WaitTimeUntilSpiritIsReleased = Duration.FromSeconds(reader.GetDouble(5)),
                WaitTimeUntilSpiritIsRefilled = Duration.FromSeconds(reader.GetDouble(6)),
            },
            ("$name", name))).SingleOrDefault();

    public Task Create(SpiritDispenserSetting setting)
        => _database.ExecuteAsync(
            """
            INSERT INTO SpiritDispenserSettings (
                Name,
                DriveTimeFromBottleChangeToHomePosSeconds,
                DriveTimeFromHomePosToBottleChangeSeconds,
                DriveTimeFromHomeToReleasePositionSeconds,
                DriveTimeFromReleaseToHomePositionSeconds,
                WaitTimeUntilSpiritIsReleasedSeconds,
                WaitTimeUntilSpiritIsRefilledSeconds)
            VALUES ($name, $bottleChangeToHome, $homeToBottleChange, $homeToRelease, $releaseToHome, $released, $refilled)
            """,
            Parameters(setting));

    public async Task<bool> Update(SpiritDispenserSetting setting)
        => await _database.ExecuteAsync(
            """
            UPDATE SpiritDispenserSettings SET
                DriveTimeFromBottleChangeToHomePosSeconds = $bottleChangeToHome,
                DriveTimeFromHomePosToBottleChangeSeconds = $homeToBottleChange,
                DriveTimeFromHomeToReleasePositionSeconds = $homeToRelease,
                DriveTimeFromReleaseToHomePositionSeconds = $releaseToHome,
                WaitTimeUntilSpiritIsReleasedSeconds = $released,
                WaitTimeUntilSpiritIsRefilledSeconds = $refilled
            WHERE Name = $name
            """,
            Parameters(setting)) > 0;

    private static (string, object?)[] Parameters(SpiritDispenserSetting setting) => new (string, object?)[]
    {
        ("$name", setting.Name),
        ("$bottleChangeToHome", setting.DriveTimeFromBottleChangeToHomePos.Seconds),
        ("$homeToBottleChange", setting.DriveTimeFromHomePosToBottleChange.Seconds),
        ("$homeToRelease", setting.DriveTimeFromHomeToReleasePosition.Seconds),
        ("$releaseToHome", setting.DriveTimeFromReleaseToHomePosition.Seconds),
        ("$released", setting.WaitTimeUntilSpiritIsReleased.Seconds),
        ("$refilled", setting.WaitTimeUntilSpiritIsRefilled.Seconds),
    };
}
