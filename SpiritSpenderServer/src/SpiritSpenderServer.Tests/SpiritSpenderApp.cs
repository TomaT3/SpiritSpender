namespace SpiritSpenderServer.Tests;

using System.Collections.Concurrent;
using System.Device.Gpio;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SpiritSpenderServer.Automatic;
using SpiritSpenderServer.Config;
using SpiritSpenderServer.HardwareControl;
using SpiritSpenderServer.HardwareControl.EmergencyStop;
using SpiritSpenderServer.Interface.HardwareControl;
using SpiritSpenderServer.Interface.NcCommunication;
using SpiritSpenderServer.Persistence;
using SpiritSpenderServer.Persistence.Positions;
using SpiritSpenderServer.Persistence.SpiritDispenserSettings;
using SpiritSpenderServer.Simulation.FluidNc;
using SpiritSpenderServer.Simulation.HardwareControlMock;
using UnitsNet;

/// <summary>
/// The real server in simulation mode, with a fast FluidNC simulator and a temporary database.
/// </summary>
public class SpiritSpenderApp : WebApplicationFactory<Program>
{
    public const int DispenserForwardPin = 18;
    public const int DispenserBackwardPin = 23;

    private readonly string _databasePath;
    private readonly bool _deleteDatabase;

    public SpiritSpenderApp() : this(Path.Combine(Path.GetTempPath(), $"spiritspender-{Guid.NewGuid():N}.db"))
    {
        _deleteDatabase = true;
        var database = new SpiritSpenderDatabase(Options.Create(new DatabaseConfig { Path = _databasePath }));
        new SpiritDispenserSettingRepository(database).Create(FastDispenser()).GetAwaiter().GetResult();
    }

    public SpiritSpenderApp(string databasePath) => _databasePath = databasePath;

    public RecordingGpioPinFactory Gpio { get; } = new();

    public IAutomaticMode Automatic => Services.GetRequiredService<IAutomaticMode>();

    public IEmergencyStop EmergencyStop => Services.GetRequiredService<IEmergencyStop>();

    public IShotGlassPositionSettingRepository Positions => Services.GetRequiredService<IShotGlassPositionSettingRepository>();

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.ConfigureAppConfiguration(config => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["CommonServerSettings:UseSimulation"] = "true",
            ["Database:Path"] = _databasePath,
        }));
        builder.ConfigureTestServices(services =>
        {
            services.AddSingleton<IGpioPinFactory>(Gpio);
            services.AddSingleton<ISerialCommunication>(_ => new FluidNcSimulator(new FluidNcSimulatorOptions { SpeedFactor = 20 }));
        });
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing && _deleteDatabase)
            File.Delete(_databasePath);
    }

    public async Task ReferenceAsync()
    {
        await WaitForInitialEmergencyStopStateAsync();
        await Automatic.ReferenceAllAxis();
        await WaitForStatusAsync(Status.Ready);
    }

    /// <summary>
    /// The emergency stop reports its state once after the debounce time. Get that out of the way first,
    /// and shorten the debounce time for the rest of the test.
    /// </summary>
    private async Task WaitForInitialEmergencyStopStateAsync()
    {
        var reported = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        EmergencyStop.EmergencyStopPressedChanged += _ => reported.TrySetResult();
        EmergencyStop.SetDebounceTime(1);
        await reported.Task.WaitAsync(TimeSpan.FromSeconds(5));
    }

    public async Task SetEmergencyStopAsync(bool isPressed)
    {
        var reported = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        void OnChanged(bool value)
        {
            if (value == isPressed) reported.TrySetResult();
        }

        EmergencyStop.EmergencyStopPressedChanged += OnChanged;
        EmergencyStop.SetEmergencyStop(isPressed);
        await reported.Task.WaitAsync(TimeSpan.FromSeconds(5));
        EmergencyStop.EmergencyStopPressedChanged -= OnChanged;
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
