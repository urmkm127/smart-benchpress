# Local workout dashboard

[Back to Smart Bench](../README.md)

An English, dependency-free viewer for exported STM2 set reports. It displays set measurements, assistance causes, issue flags, totals, a repetition chart, and downloadable JSON.

**Press D to publish the sets recorded so far.** You can continue training afterward. The next set starts a new recording group, while the previous report stays visible until the next D-key export. See [report lifecycle](../docs/integration.md#d-key-report-export-and-continued-training).

## Run

From the repository root:

```powershell
python dashboard/serve.py
```

On Windows, double-click `dashboard/start.cmd` if preferred. It tries `py -3`, then `python`. No pip or npm installation is needed.

1. Keep the server window open and use its printed localhost address in desktop Chrome or Edge.
2. Connect **STM2's ST-LINK USB port** with a USB data cable. Close any serial monitor holding its COM port.
3. Click **Connect STM2** and select its `STMicroelectronics STLink Virtual COM Port` in the browser selector.
4. Register weight, wait for the first racked calibration, then unrack/rerack for each set.
5. Rerack when you want to publish the accumulated records, then press the bottom-right **D on the physical keypad**. Clear unfinished weight input with `*` first.
6. STM2 finalizes the current recording group and exports its report. LCD acknowledgement confirms STM2 processing, not laptop receipt. Use **Save results** to download JSON.
7. Unrack again to begin a new set. Recording continues in a new group using the same initial calibration. Press D while racked to publish that group later.

The server binds to `127.0.0.1` on an automatically assigned port and opens the default browser. Copy the URL to Chrome/Edge if necessary. Stop it with Ctrl+C.

## Data and behavior

STM2 sends through USART2 PA2/ST-LINK VCP at **115200 / 8N1**. The dashboard reads data only and does not command motors or sets. It requires no internet or server account.

Only complete `@BENCH ` begin/set/end transactions with matching session, cycle, count, and ordering appear. Partial reception waits for retransmission. STM2 retains its last exported report in RAM and sends it approximately every three seconds, supporting connection after export. Power loss clears board history.

The first 32 set summaries in each recording group are stored; overflow is shown and excluded from that report's totals. Zero-repetition sets appear. Invalid sets still contribute recorded values to totals, so inspect their issue labels. Missing recommendations display **Analysis deferred**.

The legacy `vl_pct` is labeled **Ascent-time increase**, reflecting its actual calculation. Scores and suggestions are firmware demonstration rules. Starting more sets does not clear the displayed report; the next D-key export replaces it with the new group. JSON downloads include receipt time and units: 0.1 kg, ms, and 0.1 degree.

## Files

| File | Purpose |
| --- | --- |
| `serve.py` | Python standard-library localhost HTTP server |
| `start.cmd` | Windows launcher |
| `dist/index.html` | English dashboard markup |
| `dist/style.css` | Responsive layout |
| `dist/app.js` | USB lifecycle, rendering, and download |
| `dist/protocol.js` | Split-input handling and complete-report validation |

`dist/` is hand-authored runtime source and belongs in Git. The board exporter is in [STM2 main.c](../firmware/stm2/Core/Src/main.c). Browser API reference: [Chrome Web Serial documentation](https://developer.chrome.com/docs/capabilities/serial/).
