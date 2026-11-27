# Build, flash, and operate

[Back to the project](../README.md)

## Environment

| Item | Configuration |
| --- | --- |
| STM32 target | STM32F103RB, Cortex-M3, 128 KB flash / 20 KB SRAM |
| STM32 runtime clock | HSI 8 MHz, initialized in application code |
| STM32 project | STM32CubeIDE / GCC; configuration references STM32Cube FW_F1 V1.8.7 |
| UNO | Arduino Uno R3, ATmega328P, 16 MHz |
| Dashboard | HTML/CSS/JavaScript, Python 3 standard-library server, desktop Chrome/Edge |

## Build and flash

1. In STM32CubeIDE, import the existing projects in `firmware/stm1`, `firmware/stm2`, and `firmware/stm3`. Keep the project names `stm1`, `stm2`, and `stm3`.
2. Confirm target `STM32F103RBTx` and linker script `STM32F103RBTX_FLASH.ld`. Build each project and download it through the matching ST-LINK. Identify probes or program one board at a time.
3. Resume execution after programming; a debugger stopped at `main()` leaves the board inactive.
4. Open [firmware/uno/uno.ino](../firmware/uno/uno.ino) in Arduino IDE. Select Arduino Uno / ATmega328P at 16 MHz and its COM port, then verify and upload.

Build the retained STM32 projects directly. The `.ioc` files describe a 64 MHz PLL setup, unlike the application's HSI 8 MHz initialization. Application code is not entirely inside CubeMX preservation blocks; regeneration can overwrite it or change timing assumptions. `main.c` is source: flash the ELF/HEX/BIN produced by a project build.

Generated `Debug` output and machine-specific launch sessions are omitted. Build locally and create a debugger configuration for your own probe. UNO's sketch folder and filename remain `uno/uno.ino`; its programming port differs from STM2's dashboard port. A different MCU or clock can trigger the sketch's compile-time check.

## Before operation

Check [wiring](hardware.md), common ground, sensor orientation, switch polarity, and unloaded servo travel. Start all boards together: set IDs and calibration are in RAM, so resetting only one board can desynchronize them.

## Keypad

```text
1  2  3  A
4  5  6  B
7  8  9  C
*  0  #  D
```

| Key | Action |
| --- | --- |
| `0`-`9` | Enter weight digits |
| `A` | Decimal point |
| `B` | Delete final character |
| `*` | Clear input |
| `#` | Confirm and transmit weight |
| `C` | No current action |
| `D` | While racked, export the current group of recorded sets to the web dashboard; new sets can still be started afterward |

Input accepts **0.1-999.9 kg** with one decimal place. For 62.5 kg, press `6`, `2`, `A`, `5`, `#`. Change weight between sets. Suggestions do not apply themselves.

## Normal set flow

1. Enter and confirm weight. UNO can queue input before receiving its first STM3 screen.
2. Keep the bar still on both J-cups during the initial calibration, typically about 2-3 seconds under suitable conditions.
3. Wait for `READY`, then unrack. Later sets reuse the saved reference without a new stationary calibration.
4. Rerack to end a set. STM2 waits up to 1500 ms for the final measurement packet before showing results or recording `I_FINAL`.
5. Review the result pages and start another set. A valid zero-repetition set returns directly to waiting rather than cycling unnecessary screens.

Unracking before the first `READY` can advance STM3's set ID, but STM1/STM2 mark calibration unavailable. Rerack to establish the first reference. If an already successful reference becomes invalid, resolve the fault and restart.

During measurement, `U` means last ascent time and `M` means maximum tilt. Warnings and assistance screens have priority. Result pages rotate about every three seconds. Each LCD row is limited to 16 characters; longer text is truncated.

## Dashboard and D-key report export

Run from the repository root:

```powershell
python dashboard/serve.py
```

Or double-click `dashboard/start.cmd` on Windows. Open the printed localhost address in Chrome/Edge, keep the server open, connect STM2's ST-LINK USB cable, and click **Connect STM2**. Close any serial monitor holding that COM port. No pip or npm packages are needed.

Rerack after any set when you want to publish the accumulated records, then press the bottom-right **D on the physical keypad**. Clear unfinished weight input with `*` first. D finalizes the current recording group and sends its report to the web dashboard.

The LCD may show `Finishing...` followed by `Workout ended` / `See laptop / USB`. These existing messages refer to preparation and finalization of the report group. STM2 acknowledgement confirms that processing, not laptop receipt. The controller remains available for another set.

To continue, unrack again when ready. STM2 starts a new recording group, and the successful initial calibration is reused. The previous report stays visible on the web while you record more sets. Press D again while racked to export the next group and update the report. See [report lifecycle and source provenance](integration.md#d-key-report-export-and-continued-training).

## Demonstration checks

| Check | Expected behavior |
| --- | --- |
| Weight | Input accepted, sequence acknowledgement confirms registration |
| Calibration | Racked `READY`; reference reused on later sets |
| Unrack/rerack | New set ID, separate counters, final-packet wait |
| Valid zero-rep set | Return to waiting without repeated calibration |
| Pedal/FSR | Cause recorded, deployment target set, counting frozen until rerack |
| Sensor/link loss | Error shown instead of treating stale values as fresh |
| D/report | Accumulated sets appear as a report without duplicate display |
| Continue after D | A new set starts normally in a new recording group, with the original calibration retained |
| USB reconnect | Retained completed report received on retransmission |
| Storage overflow | First 32 sets retained, excess count reported |

These are verification steps, not new hardware test results from this cleanup.
