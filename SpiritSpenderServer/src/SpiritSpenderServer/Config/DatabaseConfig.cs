namespace SpiritSpenderServer.Config;

public class DatabaseConfig
{
    public const string SECTION_NAME = "Database";
    public string Path { get; set; } = "data/spiritspender.db";
}
