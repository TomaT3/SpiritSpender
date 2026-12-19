namespace SpiritSpenderServer.Persistence;

using Microsoft.Data.Sqlite;
using Microsoft.Extensions.Options;
using SpiritSpenderServer.Config;

/// <summary>
/// SQLite file with all settings. Quantities are stored as plain numbers, the unit is part of the column name.
/// </summary>
public class SpiritSpenderDatabase
{
    private const string Schema = """
        CREATE TABLE IF NOT EXISTS ShotGlassPositions (
            Number INTEGER PRIMARY KEY,
            XMillimeters REAL NOT NULL,
            YMillimeters REAL NOT NULL,
            Quantity INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS SpiritDispenserSettings (
            Name TEXT PRIMARY KEY,
            DriveTimeFromBottleChangeToHomePosSeconds REAL NOT NULL,
            DriveTimeFromHomePosToBottleChangeSeconds REAL NOT NULL,
            DriveTimeFromHomeToReleasePositionSeconds REAL NOT NULL,
            DriveTimeFromReleaseToHomePositionSeconds REAL NOT NULL,
            WaitTimeUntilSpiritIsReleasedSeconds REAL NOT NULL,
            WaitTimeUntilSpiritIsRefilledSeconds REAL NOT NULL);
        CREATE TABLE IF NOT EXISTS StatusLampSettings (
            Name TEXT PRIMARY KEY,
            BlinkTimeOnSeconds REAL NOT NULL,
            BlinkTimeOffSeconds REAL NOT NULL);
        """;

    private readonly string _connectionString;

    public SpiritSpenderDatabase(IOptions<DatabaseConfig> config)
    {
        var path = Path.GetFullPath(config.Value.Path);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        _connectionString = new SqliteConnectionStringBuilder { DataSource = path, Pooling = false }.ToString();

        using var connection = new SqliteConnection(_connectionString);
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = Schema;
        command.ExecuteNonQuery();
    }

    /// <returns>The number of affected rows.</returns>
    public async Task<int> ExecuteAsync(string sql, params (string Name, object? Value)[] parameters)
    {
        await using var connection = await OpenAsync();
        await using var command = CreateCommand(connection, sql, parameters);
        return await command.ExecuteNonQueryAsync();
    }

    public async Task<List<T>> QueryAsync<T>(string sql, Func<SqliteDataReader, T> map, params (string Name, object? Value)[] parameters)
    {
        await using var connection = await OpenAsync();
        await using var command = CreateCommand(connection, sql, parameters);
        await using var reader = await command.ExecuteReaderAsync();
        var result = new List<T>();
        while (await reader.ReadAsync())
        {
            result.Add(map(reader));
        }

        return result;
    }

    private async Task<SqliteConnection> OpenAsync()
    {
        var connection = new SqliteConnection(_connectionString);
        await connection.OpenAsync();
        return connection;
    }

    private static SqliteCommand CreateCommand(SqliteConnection connection, string sql, (string Name, object? Value)[] parameters)
    {
        var command = connection.CreateCommand();
        command.CommandText = sql;
        foreach (var (name, value) in parameters)
        {
            command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        }

        return command;
    }
}
