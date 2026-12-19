namespace SpiritSpenderServer.Persistence.Positions;

using Microsoft.Data.Sqlite;
using UnitsNet;

public class ShotGlassPositionSettingRepository : IShotGlassPositionSettingRepository
{
    private const string Select = "SELECT Number, XMillimeters, YMillimeters, Quantity FROM ShotGlassPositions";

    private readonly SpiritSpenderDatabase _database;

    public ShotGlassPositionSettingRepository(SpiritSpenderDatabase database) => _database = database;

    public async Task<IEnumerable<ShotGlassPositionSetting>> GetAllSettingsAsync()
        => await _database.QueryAsync($"{Select} ORDER BY Number", Map);

    public async Task<ShotGlassPositionSetting?> GetSettingAsync(int positionNumber)
        => (await _database.QueryAsync($"{Select} WHERE Number = $number", Map, ("$number", positionNumber))).SingleOrDefault();

    public async Task<long> GetCountAsync()
        => (await _database.QueryAsync("SELECT COUNT(*) FROM ShotGlassPositions", reader => reader.GetInt64(0))).Single();

    public Task CreateAsync(ShotGlassPositionSetting setting)
        => _database.ExecuteAsync(
            "INSERT INTO ShotGlassPositions (Number, XMillimeters, YMillimeters, Quantity) VALUES ($number, $x, $y, $quantity)",
            ("$number", setting.Number),
            ("$x", setting.Position.X.Millimeters),
            ("$y", setting.Position.Y.Millimeters),
            ("$quantity", (int)setting.Quantity));

    public async Task<bool> UpdatePositionAsync(int positionNumber, Position position)
        => await _database.ExecuteAsync(
            "UPDATE ShotGlassPositions SET XMillimeters = $x, YMillimeters = $y WHERE Number = $number",
            ("$number", positionNumber),
            ("$x", position.X.Millimeters),
            ("$y", position.Y.Millimeters)) > 0;

    public async Task<bool> UpdateQuantityAsync(int positionNumber, Quantity quantity)
        => await _database.ExecuteAsync(
            "UPDATE ShotGlassPositions SET Quantity = $quantity WHERE Number = $number",
            ("$number", positionNumber),
            ("$quantity", (int)quantity)) > 0;

    public async Task<bool> ClearQuantityAsync()
        => await _database.ExecuteAsync("UPDATE ShotGlassPositions SET Quantity = $empty", ("$empty", (int)Quantity.Empty)) > 0;

    private static ShotGlassPositionSetting Map(SqliteDataReader reader) => new()
    {
        Number = reader.GetInt32(0),
        Position = new Position { X = Length.FromMillimeters(reader.GetDouble(1)), Y = Length.FromMillimeters(reader.GetDouble(2)) },
        Quantity = (Quantity)reader.GetInt32(3),
    };
}
