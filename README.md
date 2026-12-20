
| Description      | Status |
| ----------- | ----------- |
| server build on master | ![build-and-test-server](https://github.com/TomaT3/SpiritSpender/workflows/build-and-test-server/badge.svg?branch=master) |
| client build on master | ![build-and-test-client](https://github.com/TomaT3/SpiritSpender/workflows/build-and-test-client/badge.svg?branch=master) |
| latest version  | ![version](https://img.shields.io/github/v/tag/tomat3/SpiritSpender)        |
|release notes|https://github.com/TomaT3/SpiritSpender/releases|
<br>

# SpiritSpender
## History
At [SchleFaz](https://www.schlefaz.de/) evenings with friends, there has always been this one poor guy who had to refill the shot glasses. The later the evening the more spirit was spilled and more uneven filling of the shot glasses. That's how the idea of an automatic SpiritSpender was born.

## How it works
The SpiritSpender can fill up to 12 shot glasses (single or double shot). Any bottle can be used that fits into a standard "Bar Liquor Dispenser". The SpiritSpender can be controlled from any device that has an Webbrowser.
<p float="left">
  <img src="Doc/pictures/IMG_20200702_135323.jpg" alt="SpiritSpenderFront" width="40%" height="40%">
  <img src="Doc/pictures/IMG_20200702_135011.jpg" alt="SpiritSpenderElectricControlBox" width="40%" height="40%">
</p>
<br><br>

## Hardware
Main components:
- RaspberryPi 4
- ESP32 with [FluidNC](https://github.com/bdring/FluidNC) (controls the axes, connected via serial port)
- 2 stepper controller (TB6600)
- 2 stepper Motors (NEMA 17 2.0A)
- Linear Motor
- EmergencyStop

## Electrical layout
tbd

## Technical Background
2 Docker containers are running on the raspberry pi:
- ASP .NET Core Server (GPIO control/logic)
  - controlles the hardware via GPIOs in-/output and the axes via G-code to the ESP32
  - offfers a web api for client
  - stores the settings in a SQLite file (`/app/data`, needs a volume to survive updates)
- Nginx Webserver (AngularApp for UI)
  - AngularApp to control the spirit spender from e.g. mobile phone with two main tasks:
    - Setup: setup hardware / change settings
    - Pour: tap the glasses to choose how much to fill in and start the filling process. The page shows the machine live:
      position of the bottle, state of the dispenser and the signal tower

## Emergency stop
The emergency stop cuts off the stepper motors in hardware. The server also stops the dispenser motor and sends a soft reset to FluidNC.
While it is pressed, no commands are sent to FluidNC. After an emergency stop, an alarm or a movement that timed out, the axis position
is unreliable, so moving and pouring are only possible again after a new reference drive. The same applies after a restart of the server.

## Development without hardware
Tests run completely without hardware and without a database. They need the .NET 10 SDK:
```
cd SpiritSpenderServer/src
dotnet test SpiritSpenderServer.Tests
```

To run the whole server in simulation mode (GPIOs and the ESP32 with FluidNC are simulated), start Docker (e.g. Docker Desktop) and run:
```
cd SpiritSpenderServer/src
docker compose up --build
```
The API is then available at http://localhost:5000/swagger.

The server also runs in simulation mode without Docker, using the .NET 10 SDK (PowerShell):
```
cd SpiritSpenderServer/src/SpiritSpenderServer
$env:CommonServerSettings__UseSimulation = "true"
dotnet run
```
In Bash, use `CommonServerSettings__UseSimulation=true dotnet run` instead. Without this variable the server expects the real hardware.

The client needs Node.js 24. It connects to the server on localhost. The server keeps running, so use a second terminal:
```
cd SpiritSpenderClient
npm ci
npm start
```
The client is then available at http://localhost:4200.

To run the client tests (no server needed):
```
cd SpiritSpenderClient
npm test
```

## Docker images
Pushing a version tag (e.g. by publishing a release) runs the tests and then publishes the images for the Raspberry Pi (arm64):
- `ghcr.io/tomat3/spiritspender-server:<version>`
- `ghcr.io/tomat3/spiritspender-client:<version>`

`<version>` is the tag without the leading `v`. `latest` points to the newest release, pre-releases don't change it.
The commands to start the containers are in [build/buildandrundocker](build/buildandrundocker).

Versions up to v0.5.0-fluidnc.13 are only on Docker Hub, as `tomat3/spiritspender:server-v<version>` and `tomat3/spiritspender:client-v<version>`.

## Moving from MongoDB to SQLite
Versions up to v0.5.0-fluidnc.13 store the settings in MongoDB. Before the update, save them from the running old server:
```
tools/settings.sh save http://spiritspender:5000 settings-backup
```
Start the new server container with a volume for `/app/data`, then write them back:
```
tools/settings.sh restore http://spiritspender:5000 settings-backup
```
Keep the MongoDB container until the positions have been checked on the machine. The script also works as a backup later on.
