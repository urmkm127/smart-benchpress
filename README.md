# Smart Bench

**A four-board embedded bench press prototype for repetition tracking, local assistance control, and workout summaries.**

Smart Bench combines distance and tilt measurements with rack contacts, pressure sensors, and a foot pedal. Three STM32F103RB boards handle sensing, analysis, and local control; an Arduino UNO provides the keypad, LCD, and buzzer interface. A local web dashboard displays exported set reports from STM2 over USB serial.

![Complete Smart Bench prototype with bar, rack, assistance arms, LCD, keypad, and pedal](docs/images/prototype-overview.jpg)

*The lightweight demonstration model. The pedal and pressure inputs request deployment of the two servo-driven support arms.*

> This is an educational model using SG90 servos. Its load-bearing strength, physical response, and suitability for supporting a real barbell have not been validated.

## What it does

- Counts completed repetitions from filtered VL53L0X distance measurements.
- Records average and final ascent time, maximum MPU6050 tilt, errors, and assistance history.
- Calibrates once while racked and reuses the successful reference throughout the power cycle.
- Requests local assistance from a pedal press or sustained pressure on one FSR channel.
- Displays set summaries and rule-based next-set suggestions on a 16x2 LCD.
- Includes an STM2 workout exporter and an English USB serial dashboard with JSON download.

## Current source status

The supplied report and the maintainer's hardware confirmation describe D-key export of accumulated set records followed by continued training. The table below separates that operating behavior from the configuration retained in this source snapshot:

| Area | State in the supplied source |
| --- | --- |
| Main firmware | `firmware/stm1`, `firmware/stm2`, `firmware/stm3`, and `firmware/uno` |
| ADC acquisition | Both paths exist; STM3 currently defaults to **Polling**, `TEST_ADC_DMA=0`. Select `1` to evaluate DMA. |
| D-key report export | While racked, press **D** to publish the current group of recorded sets to the web dashboard. You can then unrack and start another set; the system remains running. |
| Runtime clock | STM32 application code initializes **HSI 8 MHz**. The retained `.ioc` files describe a different 64 MHz setup. |
| ADC experiment | The comparison instrumentation is present in the main STM3 source and in the separate experiment snapshot. |
| Data retention | RAM only: the first 32 set summaries per recording group. The last exported snapshot is retransmitted approximately every 3 seconds and remains available while the next group is recorded. |

**D is a report action.** It finalizes the current recording group for export. The next set starts a new recording group, reusing the successful initial calibration. The previous web report stays visible until another group is exported. See [report lifecycle and source provenance](docs/integration.md#d-key-report-export-and-continued-training) for the code-level explanation.

This reorganization translates documentation, dashboard text, comments, and diagnostic messages. It preserves the existing control logic and protocol. Reported measurements and the current acquisition defaults are described separately in the technical guides.

## System at a glance

```mermaid
flowchart LR
    TOF[VL53L0X distance] --> S1[STM1: measurement]
    IMU[MPU6050 tilt] --> S1
    S1 <-->|USART1 / 115200| S2[STM2: analysis and records]
    S2 <-->|115200| S3[STM3: rack and assistance]
    INPUTS[Rack contacts / FSRs / pedal] --> S3
    S3 -->|TIM3 PWM| SERVOS[Two SG90 servos]
    S3 <-->|9600| UNO[Arduino UNO: user interface]
    KEYS[4x4 keypad] --> UNO
    UNO --> LCD[16x2 LCD / buzzer]
    S2 -->|ST-LINK USB VCP / 115200| WEB[Local workout dashboard]
```

Assistance decisions run locally on STM3. The dashboard reads reports and does not control the servos or start sets.

## Repository layout

```text
smart-bench/
|-- README.md
|-- firmware/
|   |-- README.md
|   |-- stm1/                 # Sensor board: complete CubeIDE project
|   |-- stm2/                 # Analysis board: complete CubeIDE project
|   |-- stm3/                 # Rack, pressure, pedal, and servo board
|   `-- uno/uno.ino           # Keypad, LCD, buzzer, and software UART
|-- dashboard/
|   |-- README.md
|   |-- start.cmd             # Windows launcher
|   |-- serve.py              # Localhost HTTP server; Python standard library
|   `-- dist/                 # Hand-authored HTML, CSS, and JavaScript
|-- experiments/
|   `-- adc-acquisition/      # Standalone STM3 comparison source and results
`-- docs/
    |-- architecture.md       # Board roles, state flow, measurement, and analysis
    |-- hardware.md           # Components, pin maps, wiring, and photos
    |-- getting-started.md    # Build, flash, and operate the prototype
    |-- protocol.md           # Binary frames, flags, errors, and USB reports
    |-- integration.md        # Current limitations and troubleshooting
    |-- project-report.md     # English project narrative from the supplied report
    |-- repository-notes.md   # Folder migration, source retention, and Git hygiene
    `-- images/               # The three supplied hardware photographs
```

## Get started

1. Follow the pin maps in [Hardware](docs/hardware.md).
2. Import `firmware/stm1`, `firmware/stm2`, and `firmware/stm3` as existing STM32CubeIDE projects. Keep their project names `stm1`, `stm2`, and `stm3`.
3. Build and flash each project to its matching board. Build the existing projects directly; review the `.ioc` mismatch before regenerating code.
4. Open `firmware/uno/uno.ino` in Arduino IDE, select Arduino Uno / ATmega328P at 16 MHz, and upload it.
5. Enter the weight, press `#`, keep the bar racked and still until `READY`, then unrack to begin a set. Rerack to end it.
6. Run `python dashboard/serve.py`, open the displayed localhost address in Chrome or Edge, and select **Connect STM2**. While racked, press **D** to export the recorded sets. You can continue with new sets afterward.

Detailed instructions: [Build and operation](docs/getting-started.md) · [Dashboard](dashboard/README.md) · [Troubleshooting](docs/integration.md#troubleshooting)

## DMA evaluation

The supplied report records five runs per acquisition mode with the STM3 CPU at 8 MHz and a nominal 5 ms request period.

| Reported metric | Polling | DMA |
| --- | ---: | ---: |
| Mean acquisition-request function time | 296.2 us | 34.0 us |
| Largest observed request-function time | 358 us | 49 us |
| Mean completed three-channel batches per second | 198.46 | 198.10 |
| Largest observed rack-task start interval | 8 ms | 6 ms |

The request function returned about **88.5% sooner** with DMA. Acquisition throughput remained similar. This measures one function path, not total CPU utilization or guaranteed physical assistance latency. Full conditions, run-level values, and interpretation are in [ADC acquisition comparison](experiments/adc-acquisition/README.md).

## Project background and references

The English [project report](docs/project-report.md) summarizes the supplied 25-page report dated November 26, 2026. The hardware photos are the three images supplied with this repository cleanup.

- [Demonstration video listed in the report](https://drive.google.com/file/d/1Yio40eBT1E6OJDyUi-7wUKZZAzUto2dx/view)
- [Original repository listed in the report](https://github.com/KwonGit23/smart-bench)
- [ST UM1724: STM32 Nucleo-64 boards](https://www.st.com/resource/en/user_manual/um1724-.pdf)
- [Chrome Web Serial documentation](https://developer.chrome.com/docs/capabilities/serial/)

Retained ST driver and CMSIS licenses remain with their source files. No new repository-wide license has been assigned; see [repository notes](docs/repository-notes.md).
