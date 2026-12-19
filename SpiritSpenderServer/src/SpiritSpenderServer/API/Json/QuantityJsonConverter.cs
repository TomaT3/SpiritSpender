namespace SpiritSpenderServer.API.Json;

using System.Globalization;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using UnitsNet;
using UnitsNet.Serialization.JsonNet;

/// <summary>
/// Writes quantities as {"Unit":"LengthUnit.Millimeter","Value":82.7}. The UnitsNet converter alone takes over the
/// camel case naming of the API, but the client and tools/settings.sh rely on "Unit" and "Value".
/// Also reads "Value" as a string, because the client sends edited values that way.
/// </summary>
public class QuantityJsonConverter : JsonConverter
{
    private readonly UnitsNetIQuantityJsonConverter _converter = new();
    private readonly JsonSerializer _plainSerializer = JsonSerializer.Create();

    public override bool CanConvert(Type objectType) => typeof(IQuantity).IsAssignableFrom(Nullable.GetUnderlyingType(objectType) ?? objectType);

    public override object? ReadJson(JsonReader reader, Type objectType, object? existingValue, JsonSerializer serializer)
    {
        if (reader.TokenType != JsonToken.StartObject)
            return _converter.ReadJson(reader, objectType, existingValue, serializer);

        var json = JObject.Load(reader);
        if (json.GetValue("Value", StringComparison.OrdinalIgnoreCase) is JValue { Type: JTokenType.String } value
            && double.TryParse((string?)value, NumberStyles.Float, CultureInfo.InvariantCulture, out var number)
            && double.IsFinite(number))
        {
            value.Value = number;
        }

        using var normalized = json.CreateReader();
        normalized.Read();
        return _converter.ReadJson(normalized, objectType, existingValue, serializer);
    }

    public override void WriteJson(JsonWriter writer, object? value, JsonSerializer serializer)
        => _converter.WriteJson(writer, value, _plainSerializer);
}
