# Communication protocol

[Back to the project](../README.md)

## Binary frame

All four boards use **37-byte fixed frames** with little-endian multi-byte values.

| Offset | Length | Field |
| --- | ---: | --- |
| 0-1 | 2 | Header `0xA5 0x5A` |
| 2 | 1 | Packet type |
| 3-6 | 4 | Set ID `id` |
| 7-34 | 28 | Seven 32-bit fields, `a` through `g` |
| 35-36 | 2 | CRC16 |

CRC16 uses polynomial `0x1021`, initial value `0xFFFF`, and the 33 bytes from `type` through `g`. Change every peer together when changing the format.

| Packet | Value | Route and purpose |
| --- | ---: | --- |
| `T_RACK` | 1 | STM3 to STM2: rack, active set, assistance, FSRs, calibration token |
| `T_CONTROL` | 2 | STM2 to STM1: control and calibration token |
| `T_MEASURE` | 3 | STM1 to STM2: cumulative reps, times, tilt, final status |
| `T_UI` | 4 | STM2 through STM3 to UNO: LCD data |
| `T_KEY` | 5 | UNO to STM3: weight, input sequence, D request |
| `T_CAL_STATUS` | 6 | STM1 through STM2 to STM3: token, status, reference distance |

Units: weight **0.1 kg**, tilt **0.1 degree**, time **ms**, distance **mm**.

## UI packing

- Ordinary screens: low 16 bits of `f` hold tilt. High 16 bits hold the calibration token from STM2 to STM3, then key acknowledgement from STM3 to UNO. High 16 bits of `g` hold errors.
- Summary screens: `a[29:20]` holds the ten-bit error mask; `f` packs tilt, score, and suggested repetitions; `g` packs recommendation code, assistance cause, and exact next weight.
- Report-group finalization uses bit 30, `F_SESSION_END`. UNO sends `T_KEY.c=1` to request export; STM2 uses the rack request and returns the acknowledgement in UI state. This flag closes the current recording group, after which a new set can start normally. See [source provenance](integration.md#source-provenance) for the distinction between the archived STM3 copy and the demonstrated firmware.

Calibration tokens and weight sequence acknowledgements track transactions separately from CRC frame validation.

`session_ended` is a temporary report-group state. `complete_session()` creates the web snapshot; the next `begin()` clears the live group counters, clears the flag, and starts recording again. The `begin` and `end` JSON records delimit one report transaction, not the operating lifetime of the device.

## Error mask

LCD `ERR` is a hexadecimal OR-combination:

| Value | Name | Meaning |
| --- | --- | --- |
| `0x001` | `I_WEIGHT` | Weight information |
| `0x002` | `I_IMU` | IMU or attitude-reference validity |
| `0x004` | `I_MODEL` | Assistance configuration or initial state |
| `0x008` | `I_LINK` | Communication loss/delay |
| `0x010` | `I_FSR` | FSR data or retraction condition |
| `0x020` | `I_FINAL` | Missing final data or record limit |
| `0x040` | `I_DISTANCE` | Distance data |
| `0x080` | `I_ASSIST` | Assistance occurred |
| `0x100` | `I_BASE` | Set reference distance unavailable |
| `0x200` | `I_CAL` | Started before initial calibration was ready |

## Transport

STM1/STM2 USART1 TX use DMA1 Channel 4 and static queues of eight/four slots, including the active frame. Queue copies preserve frame memory during transfer. Queue saturation and faults are tracked. STM1 RX has a 2048-byte ring; STM2 USART1/3 RX rings have 256 bytes each. Framing, noise, overrun, and buffer-loss conditions are recorded, and parsing can reset to synchronize on the next header/CRC.

STM3 services UNO-bound TX one ready byte at a time. UNO receives through PCINT0 and Timer2. Its transmit path remains blocking and masks interrupts; Timer1 compare-flag servicing reduces lost system time. STM32 UART2 diagnostic logging can still delay main-loop work.

## USB JSON reports

STM2 emits newline-delimited JSON through USART2/ST-LINK VCP at 115200 / 8N1. Diagnostics share the stream; only `@BENCH ` lines are report records.

```text
@BENCH {"v":1,"type":"begin","session":1,"cycle":1,"count":1,"dropped":0}
@BENCH {"v":1,"type":"set","session":1,"cycle":1,"index":1,"id":1,"weight":600,"reps":5,"avg":900,"last":1000,"tilt":20,"invalid":0,"cause":0,"assisted":0,"score":25,"timeIncrease":13,"rec":1,"nextWeight":600,"nextReps":5}
@BENCH {"v":1,"type":"end","session":1,"cycle":1,"count":1}
```

This example illustrates the format and is not a measured workout. `dashboard/dist/protocol.js` handles split input and commits only matching version/session/cycle transactions with consecutive indices, valid fields, increasing set IDs, and a complete count. Partial data does not replace the displayed report.

STM2 retains the first 32 set summaries per recording group. `dropped` counts later sets excluded from that report and its totals. It retransmits the exported snapshot about every three seconds; the UI avoids duplicate display. Starting the next group does not erase the previous web snapshot. A later D-key export replaces it with the next report. Power loss clears board RAM. **Save results** downloads the received JSON with receipt time and unit labels.
