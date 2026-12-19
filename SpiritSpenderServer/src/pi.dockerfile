# Build with --platform linux/arm64. The .NET build itself runs on the platform of the build machine.
FROM mcr.microsoft.com/dotnet/aspnet:10.0-noble-arm64v8 AS base
WORKDIR /app
# The ASP.NET images listen on 8080 by default, the containers are started with -p 5000:80
ENV ASPNETCORE_HTTP_PORTS=80
EXPOSE 80

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG versionString
WORKDIR /src
COPY . .
WORKDIR "/src"
RUN dotnet publish "SpiritSpenderServer/SpiritSpenderServer.csproj" -c Release /p:Version=${versionString} -r linux-arm64 -o /app/publish

FROM base AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "SpiritSpenderServer.dll"]
