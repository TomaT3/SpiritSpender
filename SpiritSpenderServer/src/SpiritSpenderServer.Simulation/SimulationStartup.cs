namespace SpiritSpenderServer.Simulation;
using Microsoft.Extensions.DependencyInjection;
using SpiritSpenderServer.Interface.HardwareControl;
using SpiritSpenderServer.Interface.NcCommunication;
using SpiritSpenderServer.Simulation.FluidNc;
using SpiritSpenderServer.Simulation.HardwareControlMock;

public static class SimulationStartup
{
    public static void StartSimulation(IServiceCollection services)
    {
        services.AddSingleton<IGpioPinFactory, GpioPinFactoryMock>();
        services.AddSingleton<ISerialCommunication>(_ => new FluidNcSimulator());
    }
}
