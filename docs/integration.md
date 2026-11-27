# Report lifecycle, source notes, and troubleshooting

[Back to the project](../README.md)

## Report and current files

The supplied report dated November 26, 2026 describes ADC DMA and D-key export of accumulated set records. The maintainer confirms that D publishes the records and that new sets can be started afterward. Keep that operating behavior separate from the configuration and provenance of the archived source files:

| Topic | Report | Current source |
| --- | --- | --- |
| ADC | DMA demonstration and Polling comparison | Both paths present; `TEST_ADC_DMA=0` defaults to Polling |
| D-key report action | Accumulated set records are published to the web | STM2 creates a report snapshot and allows the next set to start a new recording group |
| Clock | Evaluation at CPU 8 MHz | HSI 8 MHz in application; `.ioc` describes 64 MHz |
| Measurements | Five runs per mode and scope observations | Instrumentation retained; results transcribed from report |

This cleanup preserves control logic and defaults. Reported measurements are not new tests of the reorganized package.

## D-key report export and continued training

The user-visible sequence is:

```text
Record one or more sets, reracking after each set
  -> Press D while racked
  -> Finalize the current recording group and publish its set report
  -> Keep the report visible on the web
  -> Unrack again and record a new set in a new group
  -> Press D while racked to publish the next group's report
```

D marks a boundary between recording groups. It does not halt the controller or prevent another set. Reracking ends one set; D publishes the accumulated sets in the current group. Successful initial calibration remains available for subsequent sets.

The STM2 implementation makes this distinction explicit:

| Code path | Effect |
| --- | --- |
| `complete_session()` | Waits until no set is active and final-packet processing is complete, then copies the live records into `web_sets` and marks that group finalized |
| `web_service()` | Sends the snapshot through USB serial and retransmits it approximately every three seconds |
| `on_rack()` | Accepts a later active set with a greater set ID and calls `begin()` |
| `begin()` | If the previous group was exported, clears the live group count/overflow count and `session_ended`, then starts normal set recording |

The web snapshot is separate from the live group. Starting another set therefore leaves the last exported report available. A later export replaces that snapshot and updates the dashboard. Set IDs continue across groups, while the JSON `session` field identifies each exported group.

Names such as `F_SESSION_END`, `session_ended`, and the LCD message `Workout ended` refer to finalizing a report group. The LCD acknowledgement confirms STM2 processing, not laptop reception. New sets remain available after export.

## Source provenance

The documented D-key behavior is confirmed by the maintainer's hardware use and is consistent with STM2's export-and-resume logic. In the STM3 copy supplied for this cleanup, the `T_KEY` handler only calls `register_weight()`, so the report-request forwarding path cannot be traced through that archived file. This is a source-version correspondence question to check against the flashed demonstration firmware; it is not evidence that D-key export is unavailable on the working system. This documentation revision leaves all firmware unchanged.

## Sensor recovery

STM1 can clock SCL up to nine times to release SDA, then generate STOP, provided SCL is controllable. VL53L0X software reset/reinitialization is separate from bus recovery. `service_recovery_link()` continues control reception and status during recovery. Recovery does not start in a known active set and aborts on a new active set or unhealthy control link. Retry/stall thresholds are 2000/1200 ms; `TOF_USE_XSHUT=0` selects the I2C reset path.

Restored communication does not automatically restore an invalidated calibration reference. Resolve the cause and restart after a previously successful reference becomes invalid.

## Troubleshooting

| Symptom | Checks and response |
| --- | --- |
| `Rack bar first` before weight entry | UNO version, acknowledgement state, and `render()` priority |
| `Weight queued` / `Waiting STM3 ACK` | STM3 power, D10/D11 to PB10/PB11 crossover, 9600 bps, sequence ACK |
| `Wait sensor link` | Fresh `T_CAL_STATUS`, correct token/set ID, STM1-to-STM2-to-STM3 reception; not a calibration-in-progress indication |
| Persistent `Calibrating...` | Both rack contacts, ground, IMU axes, stable bar, ToF range/target, `[CAL FAIL]` and `[CALDBG]` |
| Zero reps/errors after early unrack | Wait for first `READY`; rerack to establish reference |
| Apparent calibration every set | Mixed firmware, one-board reset, or failed first calibration retries |
| Count does not advance | ToF direction, 60 mm drop/30 mm return, 220 ms minimum, consecutive samples, error flags, assistance freeze |
| No result cycle after zero reps | Expected for a valid zero-repetition set |
| `Advice needs 3R` / `Analysis deferred` | Fewer than three unassisted reps, invalid reference time, or errors |
| Stalled ToF/I2C errors | PB6/PB7, 3.3 V pull-ups, ground, power, target, recovery stage/register logs |
| Sensor recovered but no `READY` | Previously successful reference may be invalid; resolve cause and restart |
| `LINK LOST`, CRC/FE/NE/ORE | TX/RX, ground, levels, baud, power, matching firmware, debugger halted board |
| No pressure assistance | ADC rises with force, same channel >2000 continuously for 3 s, active/unracked state |
| No servo retraction | Pedal released, all FSRs <1900, valid samples within 50 ms, configuration and power |
| Wrong servo direction | PA7=servo 1, PA6=servo 2; retraction targets intentionally 2500/500 us |
| STM3 logs pause | `TEST_QUIET=1` suppresses logs for the 10 s measurement after about 2 s warm-up; `[AB]` follows |
| D stuck at `Finishing...` | Confirm both rack contacts, no pending weight entry, STM2 final-data wait, request/acknowledgement traffic, and matching firmware versions |
| Another set starts after D | Expected: D publishes one recording group; the next set begins a new group using the saved calibration |
| Cannot open web serial | Choose STM2 ST-LINK VCP, close serial monitor, use data cable |
| USB connected, no report | Connect to STM2's VCP, press D while racked, and check `@BENCH` output; the dashboard accepts only complete transactions |
| Launcher fails | Verify Python 3 with `py -3 --version` or `python --version`; keep server open |
| UART/PWM changed after CubeMX | Restore direct initialization and review `.ioc`/runtime mismatch |

## Diagnostic ports and scope

All USB diagnostic ports use 115200 bps. STM1 logs measurement, MPU, calibration, ToF recovery, and UART state. STM2 logs calibration, UART/DMA/control state, and `@BENCH` reports. STM3 logs rack/FSR/PWM and `[AB]`. UNO logs startup/LCD discovery; its separate STM3 link is 9600 bps. Close the STM2 serial monitor before using the web connection.

The prototype has no FSR-to-supported-load conversion, servo-position feedback, independent safety controller, or power-loss history restoration. Suggestions are demonstration rules. ADC timing does not establish pedal-to-deployment latency or physical support performance.
