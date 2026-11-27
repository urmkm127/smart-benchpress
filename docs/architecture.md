# Architecture and measurement

[Back to the project](../README.md)

## Division of work

| Board | Responsibility | Main implementation |
| --- | --- | --- |
| STM1 | Sensing | Sensor initialization, first calibration, filtering, repetition count, ascent timing, tilt, and ToF recovery |
| STM2 | Analysis and records | Set-ID aggregation, final-packet wait, error tracking, suggestions, RAM storage, and USB JSON export |
| STM3 | Local physical state | Rack/unrack detection, weight registration, FSR and pedal monitoring, servo control, and UI relay |
| UNO | User interface | Weight entry, D request, LCD state/result screens, and buzzer |
| Laptop | Exported-report display | USB reception, per-set cards, totals, repetition chart, and JSON download |

STM3 decides assistance without waiting for STM2's next-set calculation. A **set** runs from unrack to rerack. A **recording group** contains the sets collected since startup or since the previous export. Pressing **D** while racked finalizes that group for the web report; the controller continues running and accepts new sets. Firmware names such as `session_ended` refer to this recording boundary. See [report lifecycle](integration.md#d-key-report-export-and-continued-training).

## State flow

```mermaid
flowchart TD
    BOOT[Power on] --> WEIGHT[Enter and confirm weight]
    WEIGHT --> RACK[Both J-cup contacts pressed]
    RACK --> CAL[Capture initial distance and attitude reference]
    CAL --> READY[READY]
    READY -->|Both contacts released| ACTIVE[Start set and count repetitions]
    ACTIVE -->|Both contacts pressed| FINAL[End set and wait for final packet]
    FINAL --> RESULT[Display result and await next set]
    RESULT -->|Unrack again| ACTIVE
    RESULT -->|Press D while racked| EXPORT[Export current recording group]
    EXPORT -->|Unrack again| NEXT[Start a new recording group]
    NEXT --> ACTIVE
    ACTIVE -->|Pedal or sustained FSR input| ASSIST[Latch assistance and freeze recording]
    ASSIST -->|Rerack| FINAL
    CAL -->|Motion or sensor fault| FAIL[Calibration failure]
    FAIL -->|Conditions restored before first success| CAL
```

Contacts are debounced for 30 ms. A stable rack pattern requires both contacts pressed for 500 ms; unrack requires both released for 100 ms. One-sided contact is an intermediate state. Starting immediately after unrack means there is no additional calibration pause; contact confirmation and communication still take time.

## Initial calibration

STM3 creates a calibration token after weight registration and stable rack detection. STM2 relays it to STM1. STM1 checks 100 stationary IMU samples, at least five valid distance samples, a distance spread no greater than 45 mm, and the expected sensor orientation. The calibration timeout is 6000 ms.

A successful reference stores the attitude baseline and `rack_height`. Later sets clear their statistics and reuse that reference. `cal_completed_once` prevents routine recalibration after the first success. Failures before success can retry under suitable conditions. If a successful reference later becomes invalid, resolve the cause and restart; restored sensor communication does not establish a new valid reference automatically.

Calibration state travels separately in `T_CAL_STATUS` so result-page field reuse does not lose it. A missing fresh calibration packet is not proof that calibration is in progress.

## Distance and repetition detection

STM1 polls for a new ToF result approximately every 10 ms. This polling interval is distinct from the sensor's actual result period. It validates range, raw status, and return signal, then applies a three-sample median filter.

Repetition detection uses the filtered **ToF distance itself**. It does not project distance using IMU tilt or integrate acceleration into position.

1. Confirm two samples at least 60 mm below the saved reference distance.
2. Track the lowest distance and the time of its most recent update.
3. Confirm two samples back within 30 mm of the reference, with at least 220 ms since descent confirmation.
4. Count one completed repetition and record the time from the last low point to the confirmed return.
5. After a measurement gap or interrupted repetition, enter `ARM_TOP` and wait for a confirmed top return.

A normal new set starts in `WAIT_DOWN`. The ascent-time metric includes sensor filtering and confirmation delay. Valid measurement range is 40-1600 mm; calibration requires a 100-1600 mm reference and sufficient usable travel. Distance gaps above 350 ms invalidate continuity.

## Tilt

The MPU6050 path estimates gravity direction and gyro bias and uses a complementary filter to estimate tilt relative to calibration. IMU data freshness is limited to 150 ms. A tilt warning turns on at 5 degrees and clears below 4 degrees. Tilt contributes to the set maximum and the rule-based score independently of distance counting.

## Assistance and servo movement

A new debounced pedal press, or one FSR staying above raw ADC value 2000 for 3000 ms, requests assistance while unracked/active. Each FSR has an independent timer; time above threshold on different channels is not combined. Stale or invalid acquisition can also request deployment during an active set.

Assistance latches `hold` until rerack and freezes repetition recording on STM1/STM2. The cause is retained in the summary. Releasing or pressing the pedal again does not retract the arms. At a valid next set, retraction requires valid FSR data, the pedal released, and every FSR below 1900. FSR data must remain fresh within 50 ms.

`servo_set()` changes the target. `servo_move_task()` approaches it by at most 25 us every 20 ms, without a large catch-up jump if the loop was delayed. Both servos deploy toward 1500 us; their retraction targets are 2500 and 500 us. A 1000 us command change takes approximately 0.8 seconds, which is not a measured shaft-travel time.

## Set aggregation

Measurement frames contain a set ID and cumulative counts. STM2 does not add repetitions again when a frame is repeated. It combines weight, repetitions, total ascent time, first one/two ascent times, final ascent time, maximum tilt, errors, and assistance cause.

On rerack, STM2 waits up to 1500 ms for the final measurement packet before recording `I_FINAL`. It stores up to 256 repetition-log entries for the current set and the first 32 set summaries of a recording group. Excess set summaries are counted as dropped.

On D-key export, `complete_session()` copies the group into a separate web-report snapshot. When the next set arrives, `begin()` clears the live group counters and resumes recording with `session_ended=false`. The exported snapshot remains available until the next export. Initial calibration is retained, and set IDs continue rather than restarting at one for each group.

## Rule-based next-set suggestions

The legacy `AI` and `vl_pct` names do not indicate a trained model or a measured velocity-loss percentage. The calculation uses ascent-time increase:

```text
reference_time = mean ascent time of the first one or two repetitions
time_increase_pct = max(0, (last_time - reference_time) / reference_time * 100)
instability_score = min(100, time_increase_pct * 1.2 + maximum_tilt_degrees * 5)
minimum score after assistance = 80
```

The firmware uses integer arithmetic and truncates divisions. The score is a demonstration heuristic, not a probability. Ascent-time increase is different from actual velocity loss; identical travel distance is not guaranteed for every repetition.

| Priority | Condition | Suggested weight | Suggested repetitions |
| --- | --- | --- | --- |
| 1 | Assistance, tilt >= 7 degrees, or score >= 70 | 85% of current weight, rounded | Current count, minimum 5 |
| 2 | Time increase >= 30%, tilt >= 5 degrees, or score >= 45 | 90% of current weight, rounded | Current count |
| 3 | Time increase < 15%, tilt < 3 degrees, and at least 8 reps | Current + 2.5 kg, rounded | Current minus 2, minimum 6 |
| 4 | Other eligible set | Keep current weight | Subtract 1 only when current count exceeds 5 |

Rounded branches use the nearest 2.5 kg increment with a 20 kg minimum. A reduction branch can therefore suggest a value above an input below 20 kg. The maintain branch retains the entered weight.

Unassisted sets require at least three repetitions, no invalid flags, and a valid reference time. Assisted sets take the reduction branch independently of those eligibility checks. Unrepresentable output suppresses the suggestion with `REC_NONE`. Suggestions never change the registered weight automatically.
