namespace SpiritSpenderServer.NC_Communication
{
    using System.ComponentModel;
    using System.Diagnostics;
    using System.Globalization;
    using System.Reactive.Linq;
    using System.Reactive.Subjects;
    using HardwareControl;
    using Persistence.Positions;
    using SpiritSpenderServer.HardwareControl.EmergencyStop;
    using SpiritSpenderServer.Interface.NcCommunication;
    using SpiritSpenderServer.NC_Communication.AxisConfigurations;
    using UnitsNet;

    public record AxisPosition(string AxisName, Length Position);

    public enum NcState
    {
        Unknown,
        Idle,
        Run,
        Home,
        Hold,
        Alarm
    }

    public interface INcCommunication : IComponentWithStatus
    {
        event Action<string>? MessageReceived;
        event Action<Position>? PositionChanged;
        NcState CurrentState { get; }
        Task InitAsync();
        Position CurrentAxisPosition { get; }
        /// <summary>False means that <see cref="CurrentAxisPosition"/> is not reliable. Updated before each new status.</summary>
        bool IsReferenced { get; }
        /// <summary>
        /// Blocks until the target is reached. Returns false if the axes are not referenced or if the
        /// movement was aborted by the emergency stop, an alarm or a timeout.
        /// </summary>
        bool DriveTo(AxisPosition[] axisPositions);
        void ReferenceAllAxis();
        void ReferenceAxis(string axisName);
        IAxisConfiguration GetAxisConfiguration(Axis axis);
        void SendCommand(string command);
    }

    public enum Axis
    {
        X,
        Y
    }

    public class NcCommunication : INcCommunication
    {
        private const int REPORT_INTERVAL_MS = 100;
        private const string SOFT_RESET = "\x18"; // Ctrl-X, a realtime character without line ending
        private const double REPORT_ROUNDING_MM = 0.0005; // FluidNC reports three decimals
        private static readonly string[] AllAxes = { "X", "Y" };

        // Guards the fields below, and keeps checking for the emergency stop and sending a movement together:
        // a movement sent after the soft reset would start as soon as the emergency stop is released.
        private readonly object _lock = new();
        private readonly HashSet<string> _referencedAxes = new();
        private string[] _axesToReference = Array.Empty<string>();
        private bool _isHoming;
        private bool _isConnected;

        private readonly ISerialCommunication _serialCommunication;
        private readonly IAxisConfiguration _xAxisConfiguration;
        private readonly IAxisConfiguration _yAxisConfiguration;
        private readonly IEmergencyStop _emergencyStop;
        private BehaviorSubject<Status> _statusSubject;

        public NcCommunication(ISerialCommunication serialCommunication, 
            IXAxisConfiguration xAxisConfiguration,
            IYAxisConfiguration yAxisConfiguration,
            IEmergencyStop emergencyStop)
        {
            _serialCommunication = serialCommunication;
            _serialCommunication.MessageReceived += MessageReceivedHandler;
            _xAxisConfiguration = xAxisConfiguration;
            _yAxisConfiguration = yAxisConfiguration;
            _emergencyStop = emergencyStop;
            
            CurrentAxisPosition = new Position();

            _statusSubject = new BehaviorSubject<Status>(emergencyStop.EmergencyStopPressed ? Status.Error : Status.NotReady);
            _emergencyStop.EmergencyStopPressedChanged += EmergencyStopPressedChanged;
        }

        public event Action<string>? MessageReceived;
        public event Action<Position>? PositionChanged;

        public NcState CurrentState { get; private set; }

        /// <summary>The longest movement takes about 4 s, so this is only reached if something is wrong.</summary>
        public TimeSpan DriveTimeout { get; init; } = TimeSpan.FromSeconds(15);

        public async Task InitAsync()
        {
            await _serialCommunication.StartAsync();
            lock (_lock)
            {
                _isConnected = true;
                if (_emergencyStop.EmergencyStopPressed)
                    SoftReset();
            }

            SetReportInterval(REPORT_INTERVAL_MS);
        }

        public void SetReportInterval(int interval)
        {
            var setIntervalString = $"$Report/Interval={interval}{Environment.NewLine}";
            _serialCommunication.Write(setIntervalString);
        }

        public Position CurrentAxisPosition { get; private set; }

        public bool IsReferenced { get; private set; }

        private void MessageReceivedHandler(string message)
        {
            MessageReceived?.Invoke(message);
            DecodeFluidNcMessage(message);
        }

        private void DecodeFluidNcMessage(string message)
        {
            if (message != null && message.StartsWith("ALARM:"))
            {
                SetNcState(NcState.Alarm);
            }
            else if (message != null && message.Contains("Reset to continue"))
            {
                // After a limit alarm FluidNC accepts no command, not even homing, until it is reset
                lock (_lock)
                {
                    SoftReset();
                }
            }
            else if (message != null && message.StartsWith("<"))
            {
                try
                {
                    string[] parts = message.TrimStart('<').TrimEnd('>').Split('|');
                    var newState = ToNcState(parts[0]);
                    SetNcState(newState);
                    string[] positions = parts[1].Substring(5).Split(',');
                    var currentXPosition = Length.FromMillimeters(double.Parse(positions[0], CultureInfo.InvariantCulture));
                    var currentYPosition = Length.FromMillimeters(double.Parse(positions[1], CultureInfo.InvariantCulture));
                    CurrentAxisPosition = new Position() { X = currentXPosition, Y = currentYPosition };
                    PositionChanged?.Invoke(CurrentAxisPosition);
                }
                catch (Exception ex)
                {
                    Console.WriteLine(ex);
                }

                //string[] feedrate = parts[2].Substring(3).Split(',');
                //int fRateXAxis = int.Parse(feedrate[0]);
                //int fRateYAxis = int.Parse(feedrate[1]);
            }
        }

        private void SetNcState(NcState state)
        {
            Console.WriteLine($"Set new nc state: {state}");
            lock (_lock)
            {
                CurrentState = state;
                UpdateReferencedAxes();
                PublishStatus();
            }
        }

        private void UpdateReferencedAxes()
        {
            switch (CurrentState)
            {
                case NcState.Home:
                    _isHoming = _axesToReference.Length > 0;
                    break;
                case NcState.Idle when _isHoming:
                    _referencedAxes.UnionWith(_axesToReference);
                    StopWaitingForHoming();
                    break;
                case NcState.Alarm:
                    _referencedAxes.Clear();
                    // Homing starts in this state, so only an alarm after its start means that it failed
                    if (_isHoming)
                        StopWaitingForHoming();
                    break;
            }
        }

        private void StopWaitingForHoming()
        {
            _axesToReference = Array.Empty<string>();
            _isHoming = false;
        }

        private bool AreAllAxesReferenced => AllAxes.All(_referencedAxes.Contains);

        private void PublishStatus()
        {
            IsReferenced = AreAllAxesReferenced;
            _statusSubject.OnNext(GetStatus());
        }

        private Status GetStatus()
        {
            if (_emergencyStop.EmergencyStopPressed)
                return Status.Error;

            return CurrentState switch
            {
                NcState.Idle => AreAllAxesReferenced ? Status.Ready : Status.NotReady,
                NcState.Run or NcState.Home => Status.Running,
                NcState.Hold or NcState.Alarm => Status.Error,
                _ => Status.NotReady
            };
        }

        public bool DriveTo(AxisPosition[] axisPositions)
        {
            lock (_lock)
            {
                if (_emergencyStop.EmergencyStopPressed || !AreAllAxesReferenced)
                {
                    Console.WriteLine("Movement refused: emergency stop pressed or axes not referenced");
                    return false;
                }

                SendCommandToSerialInterface(NcCommandCreator.FastPositioning(axisPositions));
            }

            var duration = Stopwatch.StartNew();
            while (true)
            {
                lock (_lock)
                {
                    // Emergency stop and alarm both invalidate the reference
                    if (!AreAllAxesReferenced)
                        return false;

                    if (CurrentState == NcState.Idle && AreDestinationPositionsReached(axisPositions))
                        return true;

                    if (duration.Elapsed > DriveTimeout)
                    {
                        Console.WriteLine($"Target not reached within {DriveTimeout}, stopping the axes");
                        StopAxes();
                        return false;
                    }
                }

                Thread.Sleep(50);
            }
        }

        public void ReferenceAllAxis()
        {
            SetReportInterval(REPORT_INTERVAL_MS);
            SendCommand("$H");
        }

        public void ReferenceAxis(string axisName)
        {
            SendCommand($"$H{axisName}");
        }

        public IAxisConfiguration GetAxisConfiguration(Axis axis) => axis switch
        {
            Axis.X => _xAxisConfiguration,
            Axis.Y => _yAxisConfiguration,
            _ => throw new InvalidEnumArgumentException(),
        };

        public void SendCommand(string command)
        {
            lock (_lock)
            {
                if (_emergencyStop.EmergencyStopPressed)
                {
                    Console.WriteLine($"Command ignored because of the emergency stop: {command}");
                    return;
                }

                // Also covers homing commands entered by hand
                var normalized = command.Trim().ToUpperInvariant();
                if (normalized.StartsWith("$H"))
                {
                    var axes = normalized[2..];
                    _axesToReference = AllAxes.Where(axis => axes.Length == 0 || axes.Contains(axis)).ToArray();
                    _referencedAxes.ExceptWith(_axesToReference);
                    _isHoming = false;
                }

                SendCommandToSerialInterface(command);
            }
        }

        /// <summary>
        /// Stops FluidNC and discards its queued commands. Its position is not reliable afterwards.
        /// </summary>
        private void StopAxes()
        {
            _referencedAxes.Clear();
            StopWaitingForHoming();
            PublishStatus();
            SoftReset();
        }

        private void SoftReset()
        {
            if (!_isConnected)
                return;

            try
            {
                _serialCommunication.Write(SOFT_RESET);
            }
            catch (Exception ex)
            {
                // Must not keep the other components from handling the emergency stop
                Console.WriteLine(ex);
            }
        }

        private void SendCommandToSerialInterface(string command)
        {
            _serialCommunication.Write($"{command}{Environment.NewLine}");
        }

        private bool AreDestinationPositionsReached(AxisPosition[] axisPositions)
            => IsPositionReached(axisPositions, _xAxisConfiguration, CurrentAxisPosition.X)
               && IsPositionReached(axisPositions, _yAxisConfiguration, CurrentAxisPosition.Y);

        private static bool IsPositionReached(AxisPosition[] axisPositions, IAxisConfiguration axis, Length currentPosition)
        {
            var target = axisPositions.FirstOrDefault(a => a.AxisName == axis.AxisName);
            if (target == null)
                return true;

            // A target between two motor steps is never reached exactly
            var distance = Math.Abs(target.Position.Millimeters - currentPosition.Millimeters);
            return distance <= axis.StepSize.Millimeters + REPORT_ROUNDING_MM;
        }

        private NcState ToNcState(string state) => state.ToLower() switch
        {
            "home" => NcState.Home,
            "idle" => NcState.Idle,
            "run" => NcState.Run,
            "hold" => NcState.Hold,
            "alarm" => NcState.Alarm,
            _ => NcState.Unknown
        };


        public IObservable<Status> GetStatusObservable()
        {
            return _statusSubject.AsObservable();
        }

        private void EmergencyStopPressedChanged(bool emergencyStopPressed)
        {
            lock (_lock)
            {
                if (emergencyStopPressed)
                    StopAxes();
                else
                    PublishStatus();
            }
        }
    }

    public static class NcCommandCreator
    {
        private const string FAST_POSITIONING = "G0";

        public static string FastPositioning(AxisPosition[] axisPositions)
        {
            var ncCommand = FAST_POSITIONING;
            foreach (var axisPosition in axisPositions)
            {
                ncCommand += string.Create(CultureInfo.InvariantCulture, $" {axisPosition.AxisName}{axisPosition.Position.Millimeters}");
            }

            return ncCommand;
        }
    }
}
