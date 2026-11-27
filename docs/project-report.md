# DMA-Based Bench Press Analysis and Assistance System

**Project 2, Team 9 | November 26, 2026**

This English narrative is based on the supplied 25-page `emb_proj2_report.pdf`. Detailed wiring, operation, and protocol information are in the linked technical guides. [Integration status](integration.md) distinguishes the report's demonstration from the current source snapshot.

## Background and objectives

A repetition count alone cannot describe a bench press set: the final ascent may slow down, the bar may tilt, or the user may need assistance while both hands are occupied. This project connects exercise measurement and local assistance inputs in one embedded workflow.

The objectives were to record repetitions, average/final ascent time, and maximum tilt; accept pedal and sustained-pressure assistance requests; show immediate set results on an LCD; and publish accumulated set records on a laptop when requested. DMA was evaluated to let CPU work overlap recurring acquisition and transfer.

The hardware is a lightweight model with three STM32F103RB boards and one Arduino UNO. It demonstrates control logic and servo PWM, without establishing real-barbell load support.

## Physical design and workflow

The model includes the sensor-equipped bar, two J-cup contact switches, LCD, matrix keypad, two servo-driven support arms, and a floor-level pedal. The MPU6050 is near the right bar end; FSRs monitor pressure at the bar. See [hardware photographs and pin maps](hardware.md).

STM1 measures distance and attitude. STM2 combines measurements and rack/assistance state using a shared set ID. STM3 reads physical inputs and controls support-arm PWM. UNO handles weight entry, LCD, and buzzer. Assistance decisions do not wait for STM2 analysis.

The user registers weight while racked, then waits for the first successful stationary calibration. Later sets reuse that reference, avoiding a stationary pause after unracking. Unracking starts a set, descent-and-return completes a repetition, and reracking ends the set. Assistance latches deployment and freezes recording until rerack. See [Architecture](architecture.md).

Pressing D while racked publishes the current group of accumulated set records over USB. The maintainer confirms this behavior on the demonstrated hardware. UNO waits for acknowledgement, and STM2 waits for pending set finalization before copying the group into its web-report snapshot. The controller continues running: unracking again starts a new set and a new recording group, reusing the successful initial calibration. The previous report remains visible until the next export. See [report lifecycle and source provenance](integration.md#d-key-report-export-and-continued-training).

## Implementation principles

**Register-level control.** Application code explicitly configures peripheral registers. UNO separates Timer1's 1 ms clock from Timer2 software-UART sampling, disables Timer0, uses hardware TWI for LCD I2C, and rewrites only changed characters. Retained HAL/CMSIS and Arduino build support remain part of the projects.

**Queued transmission.** STM1/STM2 copy USART1 frames into static DMA queues of eight/four slots. This protects buffer lifetime after the transmit function returns. RX rings, CRC checks, loss counters, and parser resets handle damaged or missing frames. UNO transmission remains blocking; its bit-wait routine services Timer1 flags to reduce time loss. STM3 services UNO-bound TX one byte at a time.

**ADC snapshots.** STM3 DMA mode scans channels 0, 1, and 4 into a circular buffer. DMA1 Channel 1 moves three 16-bit values. The completion ISR copies a timestamped, sequenced snapshot; the main loop reads a consistent snapshot and counts skipped completions. Channel conversions are sequential. CPU work remains for requests, interrupts, and decisions.

**Local pressure and servo control.** Each FSR has an independent three-second timer above threshold 2000. Values below threshold or stale/invalid data reset continuity. Assistance stays latched until rerack. TIM3 generates PWM, while software moves commands by 25 us every 20 ms. ADC DMA does not generate servo waveforms. The approximately 0.8 s command transition is not measured shaft travel.

**Consistent measurement.** Calibration tokens synchronize the first reference. It uses 100 stable IMU samples, at least five valid distances, a maximum 45 mm spread, and a six-second timeout. Median filtering, validity checks, descent/return hysteresis, and consecutive confirmations support counting. Interrupted repetitions re-arm at the top. Tilt is computed independently from ToF distance.

**Result integrity.** STM2 separates reracking, which ends one set, from D-key export, which finalizes the current recording group. It waits for final data and retains up to 32 summaries per group. Starting another set clears the live group counters while preserving the last exported snapshot. The dashboard accepts only a matching complete begin/set/end transaction and downloads JSON. Its display of `vl_pct` is called ascent-time increase, reflecting the actual calculation. Suggestions are rule-based rather than a trained model.

## DMA evaluation

The report compares five 10-second runs per mode after approximately two seconds of warm-up. Conditions: CPU 8 MHz, ADC 4 MHz, 239.5-cycle sampling, PA0/PA1/PA4, nominal 5 ms requests. Polling uses sequential individual conversions; DMA uses a three-channel scan.

Mean request-function elapsed time fell from **296.2 us to 34.0 us**, approximately **88.5%**. Completed throughput remained similar at **198.46 versus 198.10 batches/s**. No skipped completed batches or acquisition timeouts were observed in the reported runs.

Scope traces show the DMA request returning while acquisition continues. A separate trace shows `rack_task()` overlapping acquisition, while the corresponding Polling task occurs afterward. The representative task pulse is 88 us in both modes: the result demonstrates overlap, not a faster decision function.

This is not an 88.5% reduction in total CPU utilization, a worst-case response guarantee, or a measurement of physical assistance speed. See the [full experiment table and interpretation](../experiments/adc-acquisition/README.md).

## Challenges and solutions

| Challenge | Approach |
| --- | --- |
| Different MCU clocks and peripheral timing | Explicit initialization and separate timer responsibilities |
| Blocking UART and buffer lifetime | Static DMA queues and one-byte services where implemented |
| Stuck I2C or stalled ToF | SCL pulses, STOP, sensor reset/reinitialization, continued control-link servicing |
| Unstable calibration and repeated pauses | First stable rack reference, token synchronization, reuse after success |
| Noisy distance or interrupted repetition | Validity checks, median filter, hysteresis, consecutive samples, top re-arming |
| Repeated assistance and abrupt PWM commands | Latched state and gradual target approach |
| Partial laptop result | Final-data wait, retained snapshot, complete-transaction validation |

## Demonstration and outcomes

The report's demonstration includes preparation and calibration, a normal five-repetition set, a pedal-assisted set, and a sustained-pressure-assisted set. The example dashboard records three sets, 11 repetitions, **755 kg-reps** of volume, and two assisted sets. Its volume is `60 x 5 + 80 x 4 + 67.5 x 2`. Sets with issue flags still contribute recorded values to totals and must be reviewed individually.

The outcome is a four-board embedded flow from physical input to measurement, local assistance, and results. The DMA evaluation supports earlier return from the acquisition request and overlap with CPU work. Real load support, physical servo response, and suitability of exercise suggestions remain separate validation topics.

The report lists a [demonstration video](https://drive.google.com/file/d/1Yio40eBT1E6OJDyUi-7wUKZZAzUto2dx/view) and [original repository](https://github.com/KwonGit23/smart-bench). These references are retained as supplied.
