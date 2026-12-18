# ESP32-S3 Ultrasonic Radar System

**English** · [Türkçe](README.tr.md) | [Setup](#setup) · [System architecture](#system-architecture) · [What I learned](#what-i-learned)

An ESP32-S3 moves an HC-SR04 ultrasonic sensor in one-degree steps using an SG90 servo. A browser dashboard plots each reading by angle and distance, with controls for the sweep limits and proximity alerts.

**[Try the live simulation](https://emredurur.github.io/ESP32-RADAR/)** · [Watch the hardware demo](docs/demo/radar-demo.gif) · [Releases](https://github.com/emredurur/ESP32-RADAR/releases)

Click **Başlat** (Start) in the simulator. Look for an obstacle 40 cm away near 60°. Move the alert slider below 40 cm to see the trace change color.

![Live radar sweep with obstacle traces fading as the sensor moves on](docs/demo/radar-demo.gif)

I built this project to improve my software development skills by controlling a physical system. I designed each stage as a separate module, from timing an ultrasonic echo to drawing the result in the browser.

## Features

- **Scan controls** — Start and stop a scan, set the sweep angles and adjust the alert distance from a phone or computer.
- **Obstacle traces** — A dashed blue arc marks the threshold. Readings at or inside the arc appear in red, and those beyond it appear in orange. Each trace fades over two seconds after the last detection.
- **Live feedback** — The display shows angle, distance and direction. The alert panel prioritizes nearby obstacles detected in the last two seconds. If the connection drops, the interface flags stale data and keeps trying to reconnect.

<details>
<summary>What changes when you move the alert threshold?</summary>

The object is about 92 cm away in both frames. Lowering the threshold from 124 cm to 24 cm turns the traces in that area orange.

| 124 cm threshold · Near | 24 cm threshold · Far |
| --- | --- |
| ![Red obstacle traces](docs/images/alert-near.png) | ![Orange obstacle traces](docs/images/alert-far.png) |

[Watch the threshold adjustment](docs/demo/alert-threshold.gif) · [Open the full dashboard](docs/images/radar-interface.png)

</details>

## Setup

Choose **A** to try the interface on a computer or **B** to take real measurements. The two paths are independent.

### Download the project

On [GitHub](https://github.com/emredurur/ESP32-RADAR), select **Code → Download ZIP** and extract the archive. With Git, run the following commands instead.

```bash
git clone https://github.com/emredurur/ESP32-RADAR.git
cd ESP32-RADAR
```

Run all commands from the folder containing `platformio.ini`. The ZIP may extract to `ESP32-RADAR-main`. In VS Code, open that folder and select **Terminal → New Terminal**.

### A. Try it on a computer

1. Install [Node.js LTS](https://nodejs.org/). Check the installation with `node --version` in a new terminal.
2. Start the local server. It uses only built-in Node.js modules, so you can skip `npm install`.

   ```bash
   node tools/mock-device.cjs
   ```

3. Leave the terminal open and choose one of the following browser tests. The interface labels are in Turkish.

   - **[Browser simulation](http://127.0.0.1:3000/?mode=sim)** — Click **Başlat** (Start). Look for an obstacle at 40 cm near 60°. Click **60° engelini kaldır** (Remove the 60° obstacle) and watch the trace fade. The browser generates the readings.
   - **[Mock device](http://127.0.0.1:3000/)** — The interface shows **Mod: Cihaz** (Device mode). The local Node.js server handles HTTP requests. Try **Başlat** and **Durdur** (Stop), refreshing the [state endpoint](http://127.0.0.1:3000/api/state) in another tab to inspect `running` and `samples`.

4. Press **Ctrl+C** in the terminal to stop the server.

### B. Scan with an ESP32-S3

<details>
<summary>Parts, PlatformIO setup, wiring and first scan</summary>

#### 1. Gather the hardware

- ESP32-S3 N16R8 development board with 16 MB flash and 8 MB PSRAM
- HC-SR04 ultrasonic sensor and SG90 positional servo
- Sensor bracket, servo horn and mounting screws
- Five 1 kΩ ¼ W resistors and one 470 µF 16 V electrolytic capacitor
- Breadboard, jumper wires and a USB data cable
- Regulated 5 V supply rated for the servo's peak current

Use the board's USB-UART port for the first upload. You can wire the sensor and servo afterwards with power disconnected.

#### 2. Set up PlatformIO

1. Install [VS Code](https://code.visualstudio.com/) and the [PlatformIO IDE extension](https://docs.platformio.org/en/latest/integration/ide/vscode.html).
2. Select **File → Open Folder**, open the project root and wait for PlatformIO to finish its initial setup.
3. Open **PlatformIO → Quick Access → Miscellaneous → PlatformIO Core CLI** in the sidebar. Check that `pio --version` works.

The `radar_esp32s3` environment in [`platformio.ini`](platformio.ini) uses `esp32-s3-devkitc-1` as its base build profile with separate N16R8 memory settings. PlatformIO downloads ArduinoJson on the first build.

The firmware was built with Espressif 32 9.0.0, Arduino-ESP32 4.0.0 and ArduinoJson 7.4.3.

#### 3. Configure USB and Wi-Fi

PlatformIO tries to [detect the upload port automatically](https://docs.platformio.org/en/latest/projectconf/sections/env/options/upload/upload_port.html). If it selects the right board, skip ahead to Wi-Fi configuration. To select a port manually, run [the port listing command](https://docs.platformio.org/en/latest/core/userguide/device/cmd_list.html) once before plugging in the board and again after connecting USB-UART.

```bash
pio device list
```

Find the new port. For example, if Windows lists `COM5`, add these lines under `[env:radar_esp32s3]` in `platformio.ini`.

```ini
upload_port = COM5
monitor_port = COM5
```

On macOS, look for a name such as `/dev/cu.usbmodem…`. Linux may list `/dev/ttyACM0` or `/dev/ttyUSB0`.

In [`firmware/src/main.cpp`](firmware/src/main.cpp), `wifiName` sets the board's access point name (default **Radar-ESP32**). The default `wifiPassword` is a public demo password. For your own device, choose a dedicated password of [at least eight characters](https://docs.espressif.com/projects/arduino-esp32/en/latest/api/wifi.html) and keep it out of commits.

#### 4. Upload the firmware and web interface

Keep the computer online for the first build. Close any serial monitor. Run each command in order and wait for `SUCCESS` before continuing.

```bash
pio run -e radar_esp32s3
pio run -e radar_esp32s3 -t upload
pio run -e radar_esp32s3 -t uploadfs
```

The first command builds the C++ firmware. `upload` writes it to the board. [`uploadfs`](https://docs.platformio.org/en/latest/platforms/espressif32.html) writes the contents of `web/` to LittleFS. Complete both uploads the first time. For later changes confined to `web/`, run just `uploadfs`.

#### 5. Wire the sensor and servo

**Disconnect USB and all other power sources.** Follow the GPIO labels on the board. Labels such as A20 in the schematic refer to breadboard positions in the prototype.

> **Servo power**
>
> The schematic shows the prototype's shared 5 V rail. I haven't verified how much current the board can supply through its 5 V pin over USB. I recommend a separate regulated 5 V servo supply. Connect the servo's red wire and the capacitor's positive lead only to that supply's positive terminal. Keep the two positive rails separate and [connect the grounds together](https://learn.adafruit.com/using-servos-with-circuitpython/hardware).

![ESP32-S3, SG90 and HC-SR04 wiring with an ECHO voltage divider](docs/images/circuit-schematic.svg)

- **HC-SR04** — Connect VCC to the board's 5 V, GND to common ground and TRIG to GPIO21.
- **ECHO divider** — Never connect the [5 V ECHO output](https://learn.adafruit.com/ultrasonic-sonar-distance-sensors/pinouts) directly to GPIO47. Connect five 1 kΩ resistors in series from ECHO to GND. Connect GPIO47 between the second and third resistors, counting from ECHO. A 5 V input produces about 3 V at this junction.
- **SG90** — Connect the orange signal wire to GPIO14, red to servo +5 V and brown to common ground.
- **[Capacitor](https://learn.adafruit.com/adafruit-arduino-lesson-14-servo-motors/if-the-servo-misbehaves)** — Connect it across the servo supply. The positive lead goes to servo +5 V and the negative lead marked by the stripe goes to GND.

Secure the sensor to the bracket and the bracket to the servo horn. Leave enough slack for the wires and check that the bracket can move freely across the sweep.

#### 6. Run the first scan

1. Power the system and connect your phone or computer to **Radar-ESP32**, or the network name you configured.
2. Open [http://192.168.4.1](http://192.168.4.1). Check for **Mod: Cihaz** (Device mode) and **Veri Durumu: Güncel** (Data up to date).
3. Place a flat-sided box about 40 cm in front of the sensor. Press **Başlat**. The default sweep covers 75°–105°. With the default 50 cm threshold, the box should produce a red trace and a **Yakın engel** (Near obstacle) alert.
4. Watch the trace fade over about two seconds as the sweep moves away. Press **Durdur** to stop the servo and clear the traces.
5. To change settings, press **Durdur**, adjust the values, press **Uygula** (Apply), then **Başlat**. Choose angles within 30°–150° at least 10° apart and a threshold of 5–150 cm. During a scan, the slider previews changes locally. Rebooting the board restores the defaults.

</details>

<details>
<summary>Setup troubleshooting</summary>

- **Command `pio` missing** — Open the PlatformIO Core CLI terminal inside VS Code.
- **No new serial port** — Check the USB-UART connection, use a data cable and list the ports again.
- **Unknown `ledcAttach`** — Check the Arduino-ESP32 version in the build log. The servo driver uses the [LEDC API introduced in 3.0](https://docs.espressif.com/projects/arduino-esp32/en/latest/migration_guides/2.x_to_3.0.html).
- **Wi-Fi connects but the page fails** — Open the [state endpoint](http://192.168.4.1/api/state). If it returns JSON and the home page reports a filesystem error, repeat `uploadfs` and reboot.
- **Unsure of the IP address** — With USB-UART connected, run `pio device monitor -b 115200` and press RESET. Read the IP address printed at startup. Exit with **Ctrl+C**.
- **Board resets when the servo moves** — Disconnect power and check the servo supply capacity, common ground and capacitor polarity.

</details>

## System architecture

![Data flow between the ESP32-S3, servo, sensor and browser](docs/images/system-architecture.svg)

1. The [scanner](firmware/src/scanner.cpp) commands the [servo](firmware/src/servo_control.cpp) in one-degree steps. The [sensor module](firmware/src/distance_sensor.cpp) calculates distance from the round-trip time of each ultrasonic pulse.
2. The [ESP32 HTTP server](firmware/src/main.cpp) serves the interface from LittleFS and returns readings as JSON. The [browser](web/app.js) schedules a new poll 200 ms after each state request finishes and draws the samples on Canvas.
3. [`transport.js`](web/transport.js) connects the same interface to the ESP32, the [Node.js mock server](tools/mock-device.cjs) or the [browser simulation](web/simulation.js). This lets me test rendering and HTTP commands separately before running them on the board.

### HTTP API

Send POST requests with `Content-Type: application/json`. Successful commands return the updated system state.

| Request | Purpose or JSON body |
| --- | --- |
| `GET /api/state` | Scan status, angle, distance, settings and samples |
| `POST /api/scan` | Start with `{"running":true}` or stop with `{"running":false}` |
| `POST /api/settings` | While stopped, send `{"minAngle":75,"maxAngle":105,"alertCm":50}` |

The `samples` array holds the last measurement for each sampled angle. The highest `seq` identifies the newest sample. Moving to a new angle clears the top-level `distanceCm` to `null`. Within a **sample**, `null` means the sensor received no echo or the measurement fell outside 5–150 cm.

## Engineering challenges

| Challenge | How I addressed it |
| --- | --- |
| Keeping controls responsive while the servo moves | I scheduled servo steps with `millis()` so the main loop could handle HTTP requests between steps. I capped the echo wait at 15 ms. |
| A sweep line that jumped between updates | I used `requestAnimationFrame` to interpolate from the displayed angle to the next reported angle. |
| Old detections reappearing with every response | I tracked fresh samples by `seq` and recorded their arrival time in the browser. Repeated samples can no longer reset the fade timer. |
| A frozen view that looked live after a disconnect | I added a visible data status and kept polling after failed requests. |
| Simulation logic mixed with device requests | I gave both modes the same state, scan and settings functions in `transport.js`. |
| Locating faults as the project grew | I separated sensing, servo control, scanning, HTTP and rendering so I could check each component's inputs and outputs independently. |

## What I learned

This was my first project with an ESP32, Arduino and C++. I had just started learning JavaScript, and most of my knowledge of circuits came from physics classes.

The hardest part was writing the ESP32 firmware. While learning C++, I also had to decide when to move the servo and when to take a measurement. Following a single reading from the serial monitor through a JSON response to a line drawn in JavaScript helped me understand how the hardware and browser communicate.

When I redesigned the dashboard, I kept the working demo on `main` and developed the new interface on a separate Git branch. I merged it after testing on the board. That experience taught me how to keep commits focused and split code into modules with clear responsibilities.
