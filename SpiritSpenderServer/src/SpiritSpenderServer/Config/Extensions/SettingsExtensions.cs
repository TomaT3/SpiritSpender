namespace SpiritSpenderServer.Config.Extensions;

public static class SettingsExtensions
{
    public static void MapSettings(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<DatabaseConfig>(configuration.GetSection(DatabaseConfig.SECTION_NAME));
        services.Configure<CommonServerSettings>(configuration.GetSection(nameof(CommonServerSettings)));
        services.Configure<SerialCommunicationConfig>(configuration.GetSection(SerialCommunicationConfig.SECTION_NAME));
    }
}
