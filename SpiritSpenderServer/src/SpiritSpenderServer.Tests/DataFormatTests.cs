namespace SpiritSpenderServer.Tests;

using System.Globalization;
using System.Text;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using SpiritSpenderServer.Persistence.Positions;
using SpiritSpenderServer.Persistence.Serialization;
using UnitsNet;

/// <summary>
/// Pins the formats the client and the existing database rely on, so that package updates cannot change them unnoticed.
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
        var position = (await _app.Positions.GetSettingAsync(2)).Position;
        Assert.Equal((10.5, 20), (position.X.Millimeters, position.Y.Millimeters));
    }

    [Fact]
    public void Database_stores_quantities_as_text()
    {
        // Invariant as in the container. UnitsNet writes with the UI culture but parses with the regular one.
        var (culture, uiCulture) = (CultureInfo.CurrentCulture, CultureInfo.CurrentUICulture);
        CultureInfo.CurrentCulture = CultureInfo.CurrentUICulture = CultureInfo.InvariantCulture;
        try
        {
            Assert.Equal("82.7 mm", Store(new LengthBsonSerializer(), Length.FromMillimeters(82.7)));
            Assert.Equal("1.4 s", Store(new DurationBsonSerializer(), Duration.FromSeconds(1.4)));
            Assert.Equal(82.7, Load(new LengthBsonSerializer(), "82.7 mm").Millimeters, precision: 6);
            Assert.Equal(1.4, Load(new DurationBsonSerializer(), "1.4 s").Seconds, precision: 6);
        }
        finally
        {
            (CultureInfo.CurrentCulture, CultureInfo.CurrentUICulture) = (culture, uiCulture);
        }
    }

    private static string Store<T>(IBsonSerializer<T> serializer, T value)
    {
        var document = new BsonDocument();
        using var writer = new MongoDB.Bson.IO.BsonDocumentWriter(document);
        writer.WriteStartDocument();
        writer.WriteName("v");
        serializer.Serialize(BsonSerializationContext.CreateRoot(writer), value);
        writer.WriteEndDocument();
        return document["v"].AsString;
    }

    private static T Load<T>(IBsonSerializer<T> serializer, string value)
    {
        using var reader = new MongoDB.Bson.IO.BsonDocumentReader(new BsonDocument("v", value));
        reader.ReadStartDocument();
        reader.ReadName();
        return serializer.Deserialize(BsonDeserializationContext.CreateRoot(reader));
    }
}
