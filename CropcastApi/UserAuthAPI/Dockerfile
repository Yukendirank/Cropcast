FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY UserAuthAPI.csproj .
RUN dotnet restore UserAuthAPI.csproj
COPY . .
RUN dotnet publish UserAuthAPI.csproj -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "UserAuthAPI.dll"]
