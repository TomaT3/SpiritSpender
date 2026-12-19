namespace SpiritSpenderServer.API.SignalR.Hubs;

using Microsoft.AspNetCore.SignalR;

public class MachineHub : Hub<IMachineHub>
{
    private readonly MachineHubInformer _informer;

    public MachineHub(MachineHubInformer informer) => _informer = informer;

    public override async Task OnConnectedAsync()
    {
        await _informer.SendLastStateAsync(Clients.Caller);
        await base.OnConnectedAsync();
    }
}
