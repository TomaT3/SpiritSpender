namespace SpiritSpenderServer.Interface.NcCommunication;

public interface ISerialCommunication
{
    event Action<string>? MessageReceived;
    Task StartAsync();
    void Write(string text);
}
