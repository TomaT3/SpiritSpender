namespace SpiritSpenderServer.Tests;

using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SpiritSpenderServer.HardwareControl.SpiritSpenderControl;
using SpiritSpenderServer.NC_Communication;
using UnitsNet;

/// <summary>
/// Pins the messages the client receives via SignalR.
/// </summary>
public sealed class SignalRTests : IAsyncLifetime
{
    private const string TargetPosition = """{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}""";

    // After the reference drive
    private const string ReadyState = """{"automatic":"Ready","axes":"Ready","dispenser":"Ready","isEmergencyStopPressed":false,"areAxesReferenced":true,"dispenserPosition":"BottleChange","dispenserTarget":"BottleChange","dispenserDrivingTimeInMs":0}""";

    private readonly SpiritSpenderApp _app = new();
    private readonly List<HubConnection> _connections = new();

    public Task InitializeAsync() => _app.ReferenceAsync();

    public async Task DisposeAsync()
    {
        foreach (var connection in _connections)
            await connection.DisposeAsync();

        _app.Dispose();
    }

    [Fact]
    public async Task Sends_the_current_position_to_a_new_client()
    {
        await DriveToTargetAsync();

        var positions = await ConnectAsync("axis", "PositionChanged");

        Assert.Equal(TargetPosition, await ReadAsync(positions));
    }

    [Fact]
    public async Task Sends_the_position_while_the_axes_move()
    {
        var positions = await ConnectAsync("axis", "PositionChanged");

        await DriveToTargetAsync();

        while (await ReadAsync(positions) != TargetPosition)
        {
        }
    }

    [Fact]
    public async Task Sends_the_messages_of_FluidNC_to_the_console()
    {
        var messages = await ConnectAsync("nc-communication", "MessageReceived");

        _app.Services.GetRequiredService<INcCommunication>().SendCommand("unknown");

        while (await ReadAsync(messages) != "\"error:20\\r\"")
        {
        }
    }

    [Fact]
    public async Task Sends_the_state_of_the_machine_to_a_new_client()
    {
        var states = await ConnectAsync("machine", "StateChanged");

        Assert.Equal(ReadyState, await ReadAsync(states));
    }

    [Fact]
    public async Task Announces_each_movement_of_the_dispenser_while_pouring()
    {
        var states = await ConnectAsync("machine", "StateChanged");

        await _app.Services.GetRequiredService<ISpiritDispenserControl>().FillGlas();

        var movements = new List<string>();
        while (movements.Count < 7)
        {
            using var state = JsonDocument.Parse(await ReadAsync(states));
            var movement = $"{state.RootElement.GetProperty("dispenserPosition")}>{state.RootElement.GetProperty("dispenserTarget")} {state.RootElement.GetProperty("dispenserDrivingTimeInMs")}";
            if (movements.LastOrDefault() != movement)
                movements.Add(movement);
        }

        Assert.Equal(new[]
        {
            "BottleChange>BottleChange 0", "BottleChange>Home 20", "Home>Home 0", "Home>ReleaseSpirit 20",
            "ReleaseSpirit>ReleaseSpirit 0", "ReleaseSpirit>Home 20", "Home>Home 0"
        }, movements);
    }

    [Fact]
    public async Task Reports_the_position_as_unreliable_after_an_emergency_stop()
    {
        var states = await ConnectAsync("machine", "StateChanged");

        await _app.SetEmergencyStopAsync(true);
        await ReadUntilAsync(states, """{"automatic":"Error","axes":"Error","dispenser":"Error","isEmergencyStopPressed":true,"areAxesReferenced":false,"dispenserPosition":"Undefined","dispenserTarget":"Undefined","dispenserDrivingTimeInMs":0}""");

        await _app.SetEmergencyStopAsync(false);
        await ReadUntilAsync(states, """{"automatic":"NotReady","axes":"Error","dispenser":"NotReady","isEmergencyStopPressed":false,"areAxesReferenced":false,"dispenserPosition":"Undefined","dispenserTarget":"Undefined","dispenserDrivingTimeInMs":0}""");
    }

    [Fact]
    public async Task Sends_changed_glasses_to_all_devices()
    {
        var settings = await ConnectAsync("shot-glass-positions", "SettingsChanged");
        Assert.Equal(FirstGlass(12, 0), await ReadFirstGlassAsync(settings));
        using var otherDevice = _app.CreateClient();

        (await otherDevice.PutAsJsonAsync("api/ShotGlassPositions/1/quantity", 2)).EnsureSuccessStatusCode();
        Assert.Equal(FirstGlass(12, 2), await ReadFirstGlassAsync(settings));

        using var position = new StringContent("""{"x":{"Unit":"LengthUnit.Millimeter","Value":13.0},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}""", Encoding.UTF8, "application/json");
        (await otherDevice.PutAsync("api/ShotGlassPositions/1/position", position)).EnsureSuccessStatusCode();
        Assert.Equal(FirstGlass(13, 2), await ReadFirstGlassAsync(settings));

        (await otherDevice.PutAsync("api/ShotGlassPositions/clear", null)).EnsureSuccessStatusCode();
        Assert.Equal(FirstGlass(13, 0), await ReadFirstGlassAsync(settings));
    }

    private static string FirstGlass(int x, int quantity)
        => $$$"""{"number":1,"position":{"x":{"Unit":"LengthUnit.Millimeter","Value":{{{x}}}.0},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}},"quantity":{{{quantity}}}}""";

    private static async Task<string> ReadFirstGlassAsync(ChannelReader<string> settings)
    {
        using var message = JsonDocument.Parse(await ReadAsync(settings));
        return message.RootElement[0].GetRawText();
    }

    private static async Task ReadUntilAsync(ChannelReader<string> messages, string expected)
    {
        while (await ReadAsync(messages) != expected)
        {
        }
    }

    private async Task DriveToTargetAsync()
    {
        var nc = _app.Services.GetRequiredService<INcCommunication>();
        var target = new[] { new AxisPosition("X", Length.FromMillimeters(82.7)), new AxisPosition("Y", Length.FromMillimeters(2)) };
        Assert.True(await Task.Run(() => nc.DriveTo(target)));
    }

    private async Task<ChannelReader<string>> ConnectAsync(string hub, string method)
    {
        var connection = new HubConnectionBuilder()
            .WithUrl(new Uri(_app.Server.BaseAddress, $"signal-r/{hub}"), options =>
            {
                options.HttpMessageHandlerFactory = _ => _app.Server.CreateHandler();
                options.Transports = HttpTransportType.LongPolling;
            })
            .Build();
        _connections.Add(connection);

        var received = Channel.CreateUnbounded<string>();
        connection.On<JsonElement>(method, message => received.Writer.TryWrite(message.GetRawText()));
        await connection.StartAsync();
        return received.Reader;
    }

    private static Task<string> ReadAsync(ChannelReader<string> messages)
        => messages.ReadAsync().AsTask().WaitAsync(TimeSpan.FromSeconds(5));
}
