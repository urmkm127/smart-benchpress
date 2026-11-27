# STM3 ADC acquisition: Polling versus DMA

[Back to the project](../../README.md)

`main.c` is the former `stm3_test/main.c` comparison snapshot, not a complete standalone CubeIDE project. The main [STM3 application](../../firmware/stm3/Core/Src/main.c) also contains instrumentation and currently defaults to `TEST_ADC_DMA=0`.

Results below are transcribed from pages 19-21 of the supplied report dated November 26, 2026. They were not remeasured during this reorganization.

## Conditions and procedure

| Parameter | Setting |
| --- | --- |
| CPU / ADC clock | 8 MHz / 4 MHz |
| Inputs | PA0 / PA1 / PA4, channels 0 / 1 / 4 |
| Sampling | 239.5 cycles per channel |
| Target request interval | 5 ms, nominal 200 three-channel batches/s |
| Warm-up / capture | Approximately 2 s / 10 s |
| Mode | `TEST_ADC_DMA=0`: Polling; `1`: DMA |
| Polling | Single conversion per channel |
| DMA | Three-channel scan, DMA1 Channel 1 |
| Quiet window | `TEST_QUIET=1` suppresses diagnostics during capture |
| Trace outputs | PC0 acquisition, PC1 request path, PC2 rack task |

Change only the acquisition mode between builds. Keep board wiring, other firmware, and diagnostic conditions fixed. Capture `[AB]`, `[AB_TIME_US]`, `[AB_GAP]`, and `[AB_ERR]`. Compare requests, completions, consumed/skipped results, errors, timeouts, intervals, and request-path time. Use the snapshot in a dedicated experiment project if needed; do not accidentally replace the main application.

## Reported aggregate results

| Metric | Polling | DMA |
| --- | ---: | ---: |
| Mean request-function time | 296.2 us | 34.0 us |
| Largest observed request-function time | 358 us | 49 us |
| Mean completed batches/s | 198.46 | 198.10 |
| Mean acquisition-start interval | 5.040 ms | 5.049 ms |
| Largest observed rack-task start interval | 8 ms | 6 ms |
| Mean rack-task start interval | 0.211 ms | 0.192 ms |
| Skipped completed batches | 0 observed | 0 observed |
| Acquisition timeouts | 0 observed | 0 observed |

Mean request-function reduction: `(296.2 - 34.0) / 296.2 x 100`, approximately **88.5%**.

## Run-level values

The report groups DMA runs 1-5 into one common row. No additional individual DMA values are inferred.

| Mode / run | Completed | Request mean (us) | Request max (us) | Start mean (ms) | Start max (ms) | Rack start max (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| DMA 1-5, grouped | 1981 | 34 | 49 | 5.049 | 9 | 6 |
| Polling 1 | 1989 | 296 | 343 | 5.029 | 9 | 5 |
| Polling 2 | 1989 | 296 | 343 | 5.029 | 9 | 5 |
| Polling 3 | 1984 | 296 | 358 | 5.041 | 9 | 6 |
| Polling 4 | 1985 | 296 | 353 | 5.039 | 10 | 8 |
| Polling 5 | 1976 | 297 | 353 | 5.062 | 9 | 6 |

## Scope observations and limits

With CH1=PC0 and CH2=PC1, representative function durations are 36 us for DMA and 296 us for Polling. Acquisition stays HIGH after the DMA function returns. The photographs use 100 us/div; acquisition includes completion-ISR delay.

Moving CH2 to PC2 shows a representative `rack_task()` pulse of 88 us in both modes. DMA overlaps that work with acquisition; the corresponding Polling work occurs after acquisition. This is concurrency, not a speedup of the task itself.

- Request timing is elapsed time for one path, not total CPU utilization.
- Similar completed rates show that earlier return did not substantially raise throughput here.
- `skip=0` means completed snapshots were consumed; fewer than the nominal 2000 batches/10 s were requested.
- Mean microsecond interval outputs come from millisecond timestamps, not one-microsecond resolution for individual intervals.
- Polling has software gaps between conversions; the modes do not sample at identical instants. DMA channels are sequential, not simultaneous.
- Pedal-to-command latency, physical servo travel, and load support are not measured by these traces.
