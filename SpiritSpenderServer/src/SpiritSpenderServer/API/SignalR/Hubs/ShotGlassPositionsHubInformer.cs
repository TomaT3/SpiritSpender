namespace SpiritSpenderServer.API.SignalR.Hubs;

using Microsoft.AspNetCore.SignalR;
using SpiritSpenderServer.Persistence.Positions;

/// <summary>Keeps the glasses the same on all devices.</summary>
public class ShotGlassPositionsHubInformer
{
    private readonly IShotGlassPositionSettingRepository _repository;
    private readonly IHubContext<ShotGlassPositionsHub, IShotGlassPositionsHub> _hubContext;

    // Reading and sending belong together, otherwise outdated settings could be sent after newer ones
    private readonly SemaphoreSlim _semaphore = new(1);

    public ShotGlassPositionsHubInformer(IShotGlassPositionSettingRepository repository, IHubContext<ShotGlassPositionsHub, IShotGlassPositionsHub> hubContext)
        => (_repository, _hubContext) = (repository, hubContext);

    /// <summary>Has to be called after each change of the settings.</summary>
    public Task SendSettingsToAllAsync() => SendSettingsAsync(_hubContext.Clients.All);

    public async Task SendSettingsAsync(IShotGlassPositionsHub clients)
    {
        Task sending;
        await _semaphore.WaitAsync();
        try
        {
            // Starting to send fixes the order. Waiting for it here would let one slow device hold up all others.
            sending = clients.SettingsChanged(await _repository.GetAllSettingsAsync());
        }
        finally
        {
            _semaphore.Release();
        }

        await sending;
    }
}
