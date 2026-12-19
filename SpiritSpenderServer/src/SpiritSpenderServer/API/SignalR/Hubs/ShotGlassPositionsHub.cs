namespace SpiritSpenderServer.API.SignalR.Hubs;

using Microsoft.AspNetCore.SignalR;

public class ShotGlassPositionsHub : Hub<IShotGlassPositionsHub>
{
    private readonly ShotGlassPositionsHubInformer _informer;

    public ShotGlassPositionsHub(ShotGlassPositionsHubInformer informer) => _informer = informer;

    public override async Task OnConnectedAsync()
    {
        await _informer.SendSettingsAsync(Clients.Caller);
        await base.OnConnectedAsync();
    }
}
