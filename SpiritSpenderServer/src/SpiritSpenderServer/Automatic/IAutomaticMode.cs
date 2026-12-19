namespace SpiritSpenderServer.Automatic;

using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.Persistence.Positions;

public interface IAutomaticMode : IComponentWithStatus
{
    event Action OneShotPoured;
    /// <summary>Returns false if the position was not reached.</summary>
    Task<bool> DriveToPositionAsync(Position position);
    Task ReleaseTheSpiritAsync();
    Task ReferenceAllAxis();
    Task GoToBottleChange();
}
