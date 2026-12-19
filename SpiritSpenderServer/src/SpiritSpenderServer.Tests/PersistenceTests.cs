namespace SpiritSpenderServer.Tests;

using System.Net;
using System.Net.Http.Json;
using System.Text;

public sealed class PersistenceTests : IDisposable
{
    private readonly string _folder = Path.Combine(Path.GetTempPath(), $"spiritspender-{Guid.NewGuid():N}");

    private string DatabasePath => Path.Combine(_folder, "data", "spiritspender.db");

    public void Dispose() => Directory.Delete(_folder, recursive: true);

    [Fact]
    public async Task A_new_database_starts_with_the_default_settings()
    {
        using var app = new SpiritSpenderApp(DatabasePath);
        var client = app.CreateClient();

        Assert.Equal("12", await client.GetStringAsync("api/ShotGlassPositions/count"));
        Assert.Contains("\"driveTimeFromBottleChangeToHomePos\":{\"Unit\":\"DurationUnit.Second\",\"Value\":1.4}", await client.GetStringAsync("api/SpiritDispenser/setting"));
        Assert.Contains("\"blinkTimeOn\":{\"Unit\":\"DurationUnit.Second\",\"Value\":0.5}", await client.GetStringAsync("api/StatusLamp/setting"));
    }

    [Theory]
    [InlineData("api/ShotGlassPositions/7/position", """{"x":{"Unit":"LengthUnit.Millimeter","Value":161.35},"y":{"Unit":"LengthUnit.Millimeter","Value":70.02}}""")]
    [InlineData("api/ShotGlassPositions/7/quantity", "2")]
    [InlineData("api/SpiritDispenser/setting", """{"name":"SpiritDispenser","driveTimeFromBottleChangeToHomePos":{"Unit":"DurationUnit.Second","Value":1.1},"driveTimeFromHomePosToBottleChange":{"Unit":"DurationUnit.Second","Value":1.2},"driveTimeFromHomeToReleasePosition":{"Unit":"DurationUnit.Second","Value":1.3},"driveTimeFromReleaseToHomePosition":{"Unit":"DurationUnit.Second","Value":1.45},"waitTimeUntilSpiritIsReleased":{"Unit":"DurationUnit.Second","Value":1.55},"waitTimeUntilSpiritIsRefilled":{"Unit":"DurationUnit.Second","Value":1.65}}""")]
    [InlineData("api/StatusLamp/setting", """{"name":"StatusLamp","blinkTimeOn":{"Unit":"DurationUnit.Second","Value":0.3},"blinkTimeOff":{"Unit":"DurationUnit.Second","Value":0.7}}""")]
    public async Task Changed_settings_survive_a_restart(string url, string json)
    {
        using (var app = new SpiritSpenderApp(DatabasePath))
        {
            var response = await app.CreateClient().PutAsync(url, new StringContent(json, Encoding.UTF8, "application/json"));
            response.EnsureSuccessStatusCode();
        }

        using var restarted = new SpiritSpenderApp(DatabasePath);
        Assert.Equal(json, await restarted.CreateClient().GetStringAsync(url));
    }

    [Fact]
    public async Task Clearing_the_quantities_empties_all_positions()
    {
        using var app = new SpiritSpenderApp(DatabasePath);
        var client = app.CreateClient();
        await client.PutAsJsonAsync("api/ShotGlassPositions/3/quantity", 1);

        (await client.PutAsync("api/ShotGlassPositions/clear", null)).EnsureSuccessStatusCode();

        Assert.Equal("0", await client.GetStringAsync("api/ShotGlassPositions/3/quantity"));
    }

    [Fact]
    public async Task An_unknown_position_is_not_found()
    {
        using var app = new SpiritSpenderApp(DatabasePath);
        var client = app.CreateClient();

        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync("api/ShotGlassPositions/13/setting")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PutAsJsonAsync("api/ShotGlassPositions/13/quantity", 1)).StatusCode);
    }
}
