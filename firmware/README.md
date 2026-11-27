# Firmware

Each STM32 directory remains a complete, independently importable STM32CubeIDE project. Only the parent directory changed; internal project names, include paths, startup files, linker scripts, and vendor code are retained.

| Project | Main application | Role |
| --- | --- | --- |
| STM1 | [stm1/Core/Src/main.c](stm1/Core/Src/main.c) | VL53L0X and MPU6050, initial calibration, repetition tracking, USART1 TX DMA |
| STM2 | [stm2/Core/Src/main.c](stm2/Core/Src/main.c) | Set aggregation, errors, next-set suggestions, workout storage, USB reports |
| STM3 | [stm3/Core/Src/main.c](stm3/Core/Src/main.c) | Rack contacts, FSR acquisition, pedal, servo PWM, UI relay |
| UNO | [uno/uno.ino](uno/uno.ino) | Keypad entry, 16x2 LCD, buzzer, 9600-bps software UART |

Read [Getting started](../docs/getting-started.md) for build and flash instructions and [Integration notes](../docs/integration.md#d-key-report-export-and-continued-training) for D-key report export and continued recording. The [ADC experiment](../experiments/adc-acquisition/README.md) is a comparison snapshot, not an additional complete CubeIDE project.

## Application control

The application peripherals use direct register access. The repository still includes generated support files, ST HAL/CMSIS drivers, and the Arduino build environment. UNO implements TWI and software UART without `Wire`, `SoftwareSerial`, or `Servo` libraries.

| Board | Resource | Purpose |
| --- | --- | --- |
| STM1 | TIM2 / TIM3 | Millisecond clock / microsecond delay |
| STM1 | USART1 TX, DMA1 Channel 4 | Eight-slot transmit queue |
| STM1 | USART1 RX interrupt | 2048-byte receive ring |
| STM2 | TIM4 | Millisecond clock |
| STM2 | USART1 TX, DMA1 Channel 4 | Four-slot transmit queue with completion and timeout management |
| STM2 | USART1 / USART3 RX interrupts | 256-byte receive rings |
| STM3 | TIM3 CH1 / CH2 | 20 ms servo PWM |
| STM3 | TIM4 / TIM1 | Millisecond clock / microsecond experiment timing |
| STM3 | ADC1, optional DMA1 Channel 1 | Three FSR inputs; Polling is the current default |
| UNO | Timer1 CTC | 1 ms system tick, 16 MHz / 64, `OCR1A=249` |
| UNO | PCINT0 / Timer2 | Software UART reception on D10 |
| UNO | Hardware TWI | 100 kHz LCD interface |

UNO disables Timer0 and its interrupt. Extensions must use the existing `sys_ms()` and delay implementation rather than assume ordinary Arduino `millis()` or `delay()` behavior.
