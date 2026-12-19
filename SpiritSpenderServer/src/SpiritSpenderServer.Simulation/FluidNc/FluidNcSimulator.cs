namespace SpiritSpenderServer.Simulation.FluidNc;

using System.Globalization;
using System.Text.RegularExpressions;
using System.Threading.Channels;
using SpiritSpenderServer.Interface.NcCommunication;

/// <summary>
/// Stands in for the ESP32 running FluidNC and speaks the part of its serial protocol the server uses:
/// $H, $HX, $HY, $X, $Report/Interval, G0, the soft reset (Ctrl-X) and the &lt;State|MPos:x,y,z|FS:f,s&gt; reports.
/// Acceleration is not simulated. Like the real controller it does not know about the emergency stop.
/// </summary>
public class FluidNcSimulator : ISerialCommunication, IDisposable
{
    private static readonly Regex AxisWord = new(@"([A-Z])(-?\d+(?:\.\d+)?)", RegexOptions.Compiled);

    private readonly FluidNcSimulatorOptions _options;
    private const char SoftReset = '\x18';

    // Each command carries the token of the reset that discards or aborts it
    private readonly Channel<(string Line, CancellationToken Reset)> _commands = Channel.CreateUnbounded<(string, CancellationToken)>();
    private readonly CancellationTokenSource _stop = new();
    private CancellationTokenSource _reset = new();
    private bool _needsReset;
    private TimeSpan _reportInterval = TimeSpan.FromMilliseconds(100);
    private string _state = "Alarm"; // homing is configured, so FluidNC starts locked
    private double _x;
    private double _y;

    public FluidNcSimulator() : this(new FluidNcSimulatorOptions())
    {
    }

    public FluidNcSimulator(FluidNcSimulatorOptions options) => _options = options;

    public event Action<string>? MessageReceived;

    public Task StartAsync()
    {
        _ = Task.Run(ProcessCommandsAsync);
        return Task.CompletedTask;
    }

    public void Write(string text)
    {
        // Like on the real controller a reset is not queued but takes effect immediately
        var resetIndex = text.LastIndexOf(SoftReset);
        if (resetIndex >= 0)
        {
            var aborted = Interlocked.Exchange(ref _reset, new CancellationTokenSource());
            aborted.Cancel();
            _commands.Writer.TryWrite((SoftReset.ToString(), _reset.Token));
            text = text[(resetIndex + 1)..];
        }

        foreach (var line in text.Split('\n', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries))
        {
            _commands.Writer.TryWrite((line, _reset.Token));
        }
    }

    public void Dispose()
    {
        _stop.Cancel();
        GC.SuppressFinalize(this);
    }

    private async Task ProcessCommandsAsync()
    {
        try
        {
            await foreach (var (command, reset) in _commands.Reader.ReadAllAsync(_stop.Token))
            {
                if (reset.IsCancellationRequested)
                    continue;

                using var abort = CancellationTokenSource.CreateLinkedTokenSource(_stop.Token, reset);
                try
                {
                    await ExecuteAsync(command, abort.Token);
                }
                catch (OperationCanceledException) when (!_stop.IsCancellationRequested)
                {
                    // Stopped without deceleration, so the position is lost
                    var alarm = _state == "Home" ? "ALARM:6" : "ALARM:3";
                    SetState("Alarm");
                    Send(alarm);
                }
            }
        }
        catch (OperationCanceledException)
        {
            // disposed
        }
    }

    private async Task ExecuteAsync(string command, CancellationToken abort)
    {
        const string reportInterval = "$REPORT/INTERVAL=";
        var upper = command.ToUpperInvariant();

        if (command[0] == SoftReset)
        {
            _needsReset = false;
            Send("Grbl 3.6 [FluidNC v3.6.6 (simulated) '$' for help]");
            SendReport();
        }
        else if (_needsReset)
        {
            // not even homing is possible
        }
        else if (upper.StartsWith(reportInterval) && int.TryParse(upper[reportInterval.Length..], out var interval) && interval > 0)
        {
            _reportInterval = TimeSpan.FromMilliseconds(interval);
            Send("ok");
            SendReport();
        }
        else if (upper is "$H" or "$HX" or "$HY")
        {
            await HomeAsync(homeX: upper != "$HY", homeY: upper != "$HX", abort);
        }
        else if (upper == "$X")
        {
            SetState("Idle");
            Send("ok");
        }
        else if (upper.StartsWith("G0"))
        {
            await MoveAsync(upper[2..], abort);
        }
        else
        {
            Send("error:20"); // unsupported command
        }
    }

    private async Task HomeAsync(bool homeX, bool homeY, CancellationToken abort)
    {
        SetState("Home");
        await Task.Delay(_options.HomingDuration / _options.SpeedFactor, abort);
        _x = homeX ? 0 : _x;
        _y = homeY ? 0 : _y;
        SetState("Idle");
        Send("ok");
    }

    private async Task MoveAsync(string arguments, CancellationToken abort)
    {
        if (_state == "Alarm")
        {
            Send("error:9"); // locked until homed or unlocked
            return;
        }

        var (targetX, targetY) = (_x, _y);
        foreach (Match word in AxisWord.Matches(arguments))
        {
            var value = double.Parse(word.Groups[2].Value, CultureInfo.InvariantCulture);
            if (word.Groups[1].Value == _options.X.Name) targetX = value;
            if (word.Groups[1].Value == _options.Y.Name) targetY = value;
        }

        if (IsOutOfRange(targetX, _options.X) || IsOutOfRange(targetY, _options.Y))
        {
            _needsReset = true;
            SetState("Alarm");
            Send("ALARM:2"); // soft limit
            Send("[MSG:INFO: Reset to continue]");
            return;
        }

        targetX = RoundToStep(targetX, _options.X);
        targetY = RoundToStep(targetY, _options.Y);
        var (startX, startY) = (_x, _y);
        var minutes = Math.Max(Math.Abs(targetX - startX) / _options.X.MaxRateMmPerMin, Math.Abs(targetY - startY) / _options.Y.MaxRateMmPerMin);
        var duration = TimeSpan.FromMinutes(minutes / _options.SpeedFactor);

        Send("ok");
        SetState("Run");
        for (var elapsed = _reportInterval; elapsed < duration; elapsed += _reportInterval)
        {
            await Task.Delay(_reportInterval, abort);
            _x = startX + (targetX - startX) * (elapsed / duration);
            _y = startY + (targetY - startY) * (elapsed / duration);
            SendReport();
        }

        await Task.Delay(duration < _reportInterval ? duration : _reportInterval, abort);
        (_x, _y) = (targetX, targetY);
        SetState("Idle");
    }

    private static bool IsOutOfRange(double position, SimulatedAxis axis) => position < 0 || position > axis.MaxTravelMm;

    private static double RoundToStep(double position, SimulatedAxis axis) => Math.Round(position * axis.StepsPerMm) / axis.StepsPerMm;

    private void SetState(string state)
    {
        _state = state;
        SendReport();
    }

    private void SendReport()
        => Send(string.Create(CultureInfo.InvariantCulture, $"<{_state}|MPos:{_x:F3},{_y:F3},0.000|FS:0,0>"));

    // FluidNC ends lines with \r\n, the server reads up to \n
    private void Send(string message) => MessageReceived?.Invoke(message + "\r");
}
