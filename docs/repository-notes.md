# Repository organization

[Back to the project](../README.md)

| Previous path | New path | Purpose |
| --- | --- | --- |
| `stm1/`, `stm2/`, `stm3/` | `firmware/stm1/`, `firmware/stm2/`, `firmware/stm3/` | Group complete CubeIDE projects |
| `uno/` | `firmware/uno/` | Group firmware, preserve sketch naming |
| `demo-web/` | `dashboard/` | Clarify the report viewer's role |
| `stm3_test/main.c` | `experiments/adc-acquisition/main.c` | Separate experiment snapshot |
| Long root README | Overview plus `docs/` | Focused setup, hardware, architecture, and protocol guides |
| Supplied photos | `docs/images/` | Portable English filenames and captions |

STM32 projects retain `.project`, `.cproject`, `.mxproject`, project settings, `.ioc`, `Core`, `Drivers`, startup files, linker scripts, and license notices. Project names stay `stm1`, `stm2`, and `stm3`. Control expressions, constants, register operations, algorithms, and protocol layouts are preserved. Korean comments and human-readable messages are translated; compatible identifiers such as `vl_pct` remain.

Generated `Debug` output and machine-specific `*.launch` files are omitted. The old root Eclipse wrapper and root SFR-view setting are unnecessary for importing the three actual board projects. Create debugger configurations locally.

`.gitignore` excludes builds, binaries, caches, and local IDE state. **`dashboard/dist/` is hand-authored executable source and must be committed.**

The Korean PDF remains an external reference. Its narrative and results are reorganized in English in [Project report](project-report.md) and the technical guides. The three supplied JPEGs retain their original image content, with English filenames and captions.

The D-key descriptions clarify the maintainer-confirmed workflow: export the current group of accumulated sets, then continue training with a new group. Firmware identifiers and LCD wording that use `end` refer to report-group finalization. The source-version correspondence note is kept separately in [Source provenance](integration.md#source-provenance); documentation changes do not alter firmware behavior.

Preserve existing ST/CMSIS license notices. This cleanup assigns no new overall license; the publisher must choose appropriate terms with the original contributors. The prepared directory contains no new Git history or remote setup and does not commit or push automatically.
