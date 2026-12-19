namespace SpiritSpenderServer.API.SignalR.Hubs;

using Microsoft.AspNetCore.SignalR;
using NC_Communication;
using Persistence.Positions;
using UnitsNet.Units;

public class AxisHubInformer
{
    private readonly IHubContext<AxisHub, IAxisHub> _hubContext;

    // Keeps a new client from getting an outdated position after a newer one
    private readonly object _lock = new();
    private PositionDto? _lastPosition;

    public AxisHubInformer(INcCommunication ncCommunication, IHubContext<AxisHub, IAxisHub> hubContext)
    {
        _hubContext = hubContext;
        ncCommunication.PositionChanged += PositionChangedHandler;
    }

    private async void PositionChangedHandler(Position currentPosition)
    {
        var positionDto = new PositionDto() { X = currentPosition.X.ToUnit(LengthUnit.Millimeter), Y = currentPosition.Y.ToUnit(LengthUnit.Millimeter) };

        Task sending;
        lock (_lock)
        {
            _lastPosition = positionDto;
            sending = _hubContext.Clients.All.PositionChanged(positionDto);
        }

        await sending;
    }

    /// <summary>Without this a new client would not know the position until FluidNC sends the next report.</summary>
    public Task SendLastPositionAsync(IAxisHub client)
    {
        lock (_lock)
        {
            return _lastPosition == null ? Task.CompletedTask : client.PositionChanged(_lastPosition);
        }
    }
}
