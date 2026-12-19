namespace SpiritSpenderServer.API.SignalR.Hubs;

using Microsoft.AspNetCore.SignalR;

public class AxisHub : Hub<IAxisHub>
{
    private readonly AxisHubInformer _informer;

    public AxisHub(AxisHubInformer informer) => _informer = informer;

    public override async Task OnConnectedAsync()
    {
        await _informer.SendLastPositionAsync(Clients.Caller);
        await base.OnConnectedAsync();
    }
}
