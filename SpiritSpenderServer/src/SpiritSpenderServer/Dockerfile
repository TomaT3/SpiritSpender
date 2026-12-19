FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
# The ASP.NET images listen on 8080 by default, the containers are started with -p 5000:80
ENV ASPNETCORE_HTTP_PORTS=80
EXPOSE 80

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
WORKDIR "/src/SpiritSpenderServer"
RUN dotnet publish "SpiritSpenderServer.csproj" -c Release -o /app/publish

FROM base AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "SpiritSpenderServer.dll"]