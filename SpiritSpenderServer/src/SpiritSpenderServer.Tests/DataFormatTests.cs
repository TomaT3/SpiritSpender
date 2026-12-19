namespace SpiritSpenderServer.Tests;

using System.Net;
using System.Text;
using SpiritSpenderServer.Persistence.Positions;

/// <summary>
/// Pins the format the client and tools/settings.sh rely on, so that package updates cannot change them unnoticed.
/// </summary>
public sealed class DataFormatTests : IDisposable
{
    private readonly SpiritSpenderApp _app = new();

    public void Dispose() => _app.Dispose();

    [Fact]
    public async Task Api_returns_lengths_as_unit_and_value()
    {
        var json = await _app.CreateClient().GetStringAsync("api/ShotGlassPositions/2/setting");

        Assert.Equal(
            """{"number":2,"position":{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}},"quantity":0}""",
            json);
    }

    [Fact]
    public async Task Api_accepts_a_position_in_the_same_format()
    {
        const string body = """{"x":{"Unit":"LengthUnit.Millimeter","Value":10.5},"y":{"Unit":"LengthUnit.Centimeter","Value":2.0}}""";

        var response = await _app.CreateClient().PutAsync("api/ShotGlassPositions/2/position", new StringContent(body, Encoding.UTF8, "application/json"));

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var position = (await _app.Positions.GetSettingAsync(2))!.Position;
        Assert.Equal((10.5, 20), (position.X.Millimeters, position.Y.Millimeters));
    }

    [Fact]
    public async Task Api_accepts_values_as_strings_like_the_client_sends_them()
    {
        var response = await PutXAsync("83.55");

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        Assert.Equal(83.55, (await _app.Positions.GetSettingAsync(2))!.Position.X.Millimeters);
    }

    [Theory]
    [InlineData("83,55")]
    [InlineData("")]
    [InlineData("abc")]
    [InlineData("NaN")]
    public async Task Api_rejects_strings_that_are_not_a_number(string value)
    {
        var response = await PutXAsync(value);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(82.7, (await _app.Positions.GetSettingAsync(2))!.Position.X.Millimeters);
    }

    private Task<HttpResponseMessage> PutXAsync(string value)
    {
        var body = $$$"""{"x":{"Unit":"LengthUnit.Millimeter","Value":"{{{value}}}"},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}""";
        return _app.CreateClient().PutAsync("api/ShotGlassPositions/2/position", new StringContent(body, Encoding.UTF8, "application/json"));
    }
}
