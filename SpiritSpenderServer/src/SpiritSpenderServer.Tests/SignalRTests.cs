namespace SpiritSpenderServer.Tests;

using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.SignalR.Client;
using Microsoft.Extensions.DependencyInjection;
using SpiritSpenderServer.NC_Communication;
using UnitsNet;

/// <summary>
/// Pins the messages the client receives via SignalR.
/// </summary>
public sealed class SignalRTests : IAsyncLifetime
{
    private const string TargetPosition = """{"x":{"Unit":"LengthUnit.Millimeter","Value":82.7},"y":{"Unit":"LengthUnit.Millimeter","Value":2.0}}""";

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
