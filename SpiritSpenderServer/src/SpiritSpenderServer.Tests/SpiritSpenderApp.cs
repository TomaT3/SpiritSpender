namespace SpiritSpenderServer.Tests;

using System.Collections.Concurrent;
using System.Device.Gpio;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using SpiritSpenderServer.Automatic;
using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.Interface.HardwareControl;
using SpiritSpenderServer.Interface.NcCommunication;
using SpiritSpenderServer.Persistence.Positions;
using SpiritSpenderServer.Persistence.SpiritDispenserSettings;
using SpiritSpenderServer.Persistence.StatusLampSettings;
using SpiritSpenderServer.Simulation.FluidNc;
using SpiritSpenderServer.Simulation.HardwareControlMock;
using UnitsNet;

/// <summary>
/// The real server in simulation mode, with a fast FluidNC simulator and without a database.
/// </summary>
public class SpiritSpenderApp : WebApplicationFactory<Program>
{
    public const int DispenserForwardPin = 18;
    public const int DispenserBackwardPin = 23;

    public RecordingGpioPinFactory Gpio { get; } = new();

    public IAutomaticMode Automatic => Services.GetRequiredService<IAutomaticMode>();

    public IEmergencyStop EmergencyStop => Services.GetRequiredService<IEmergencyStop>();

    public IShotGlassPositionSettingRepository Positions => Services.GetRequiredService<IShotGlassPositionSettingRepository>();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["CommonServerSettings:UseSimulation"] = "true",
            ["IoBroker:Enabled"] = "false",
        }));
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<IGpioPinFactory>(Gpio);
            services.AddSingleton<ISerialCommunication>(_ => new FluidNcSimulator(new FluidNcSimulatorOptions { SpeedFactor = 20 }));
            services.AddSingleton<IShotGlassPositionSettingRepository, InMemoryPositions>();
            services.AddSingleton<IStatusLampSettingRepository, InMemoryLampSettings>();
            services.AddSingleton<ISpiritDispenserSettingRepository>(_ =>
            {
                var settings = new InMemoryDispenserSettings();
                settings.Create(FastDispenser());
                return settings;
            });
        });
    }

    public async Task ReferenceAsync()
    {
        await Automatic.ReferenceAllAxis();
        await WaitForStatusAsync(Status.Ready);
    }

    public Task WaitForStatusAsync(Status expected) => WaitForStatusAsync(Automatic, expected);

    public static async Task WaitForStatusAsync(IComponentWithStatus component, Status expected)
    {
        var reached = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        using var subscription = component.GetStatusObservable().Subscribe(status =>
        {
            if (status == expected) reached.TrySetResult();
        });
        await reached.Task.WaitAsync(TimeSpan.FromSeconds(10));
    }

    private static SpiritDispenserSetting FastDispenser() => new()
    {
        Name = "SpiritDispenser",
        DriveTimeFromBottleChangeToHomePos = Duration.FromMilliseconds(20),
        DriveTimeFromHomePosToBottleChange = Duration.FromMilliseconds(20),
        DriveTimeFromReleaseToHomePosition = Duration.FromMilliseconds(20),
        DriveTimeFromHomeToReleasePosition = Duration.FromMilliseconds(20),
        WaitTimeUntilSpiritIsReleased = Duration.FromMilliseconds(20),
        WaitTimeUntilSpiritIsRefilled = Duration.FromMilliseconds(20),
    };
}

public class RecordingGpioPinFactory : IGpioPinFactory
{
    private readonly GpioPinFactoryMock _inner = new();

    public ConcurrentDictionary<int, IGpioPin> Pins { get; } = new();

    public IGpioPin CreateGpioPin(int pinNumber, PinMode pinMode) => Pins[pinNumber] = _inner.CreateGpioPin(pinNumber, pinMode);
}
