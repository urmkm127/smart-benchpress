# Hardware and wiring

[Back to the project](../README.md)

## Components

| Component | Quantity | Purpose |
| --- | ---: | --- |
| NUCLEO-F103RB / STM32F103RB | 3 | Measurement, analysis, and local assistance control |
| Arduino UNO R3 / ATmega328P | 1 | User interface |
| VL53L0X module | 1 | Bar-distance measurement |
| MPU6050 module | 1 | Relative tilt measurement |
| FSR and voltage-divider circuit | 3 | Sustained-pressure inputs |
| J-cup contact switch | 2 | Left and right rack detection |
| Pedal contact switch | 1 | Manual assistance request |
| SG90 servo | 2 | Model support-arm deployment and retraction |
| 4x4 matrix keypad | 1 | Weight entry and accumulated-set report export |
| 16x2 LCD with PCF8574 backpack | 1 | Status and set summaries |
| Buzzer or buzzer driver module | 1 | State notifications |
| USB data cables, power supplies, and common-ground wiring | As required | Programming, power, and dashboard connection |

## Board-to-board UART

Cross TX to the other board's RX and share ground. All links use 8 data bits, no parity, and one stop bit.

| Transmit pin | Receive pin | Baud rate | Data |
| --- | --- | ---: | --- |
| STM1 PA9 / USART1 TX | STM2 PA10 / USART1 RX | 115200 | Measurements and calibration status |
| STM2 PA9 / USART1 TX | STM1 PA10 / USART1 RX | 115200 | Set control and calibration token |
| STM2 PB10 / USART3 TX | STM3 PA10 / USART1 RX | 115200 | UI results and calibration status |
| STM3 PA9 / USART1 TX | STM2 PB11 / USART3 RX | 115200 | Rack, set, assistance, and FSR state |
| STM3 PB10 / USART3 TX | UNO D10 / software RX | 9600 | LCD status frames |
| UNO D11 / software TX | STM3 PB11 / USART3 RX | 9600 | Weight, sequence number, and D request |

STM32 and UNO use different logic voltages. Verify input tolerances and thresholds and provide suitable UART level conversion, particularly for UNO's 5 V output. STM3 analog inputs must remain within the 3.3 V input range.

## STM1: distance and tilt sensors

| Pin | Connection | Notes |
| --- | --- | --- |
| PB6 | VL53L0X SCL and MPU6050 SCL | Shared open-drain software I2C |
| PB7 | VL53L0X SDA and MPU6050 SDA | Shared software I2C |
| GND | Both module grounds | Common signal reference |
| PB0, optional | VL53L0X XSHUT | Disabled by current `TOF_USE_XSHUT=0` |

VL53L0X uses address `0x29`; MPU6050 uses `0x68`. Check the MPU6050 AD0 setting. Pull SCL and SDA up to a compatible 3.3 V logic level and inspect any pull-ups or level conversion already on the modules.

![MPU6050 mounted near the right end of the model bar](images/mpu6050-mount.jpg)

*The supplied close-up shows the MPU6050 mounting and wiring near the bar end.*

Mount the IMU with **+X downward and Y horizontal**, as expected by calibration. Arrange the ToF sensor so the measured distance decreases during descent and increases during the return. Repositioning the sensor, target surface, or rack after calibration requires a fresh power-cycle calibration.

## STM3: rack, pressure, pedal, and servos

| Pin | Function | Source configuration |
| --- | --- | --- |
| PC8 | Left J-cup switch | Internal pull-up; pressed connects to GND |
| PC9 | Right J-cup switch | Internal pull-up; pressed connects to GND |
| PC7 / D9 | Pedal | Internal pull-up; pressed connects to GND |
| PA0 / A0 | FSR 1 | ADC1 channel 0, divider output |
| PA1 / A1 | FSR 2 | ADC1 channel 1, divider output |
| PA4 / A2 | FSR 3 | ADC1 channel 4, divider output |
| PA7 / D11 | Servo 1 | TIM3 CH2; deploy 1500 us, retract 2500 us |
| PA6 / D12 | Servo 2 | TIM3 CH1; deploy 1500 us, retract 500 us |
| PC0 / PC1 / PC2 | Experiment trace outputs | Acquisition / request path / rack task when `TEST_TRACE=1` |

The NUCLEO D11/D12 labels refer to that board, independently of UNO D11/D12. Verify the NUCLEO-F103RB connector mapping against ST UM1724.

The ADC value must increase as an FSR is pressed. The source does not specify a fixed resistor value. The following divider illustrates the expected polarity:

```text
3.3 V -- FSR --+-- ADC input (PA0 / PA1 / PA4)
              |
        Fixed resistor
              |
             GND
```

Power the servos from a supply appropriate for their current demand and share signal ground with STM3. Verify the model's attachment direction and travel before using the existing pulse targets. The servo command changes gradually; it is not position feedback.

## Arduino UNO: keypad, LCD, and buzzer

| Pin | Connection |
| --- | --- |
| D2, D3, D4, D5 | Keypad rows 1-4 |
| D6, D7, D8, D9 | Keypad columns 1-4 |
| D10 | Software UART RX from STM3 |
| D11 | Software UART TX to STM3 |
| D12 / PB4 | Buzzer control; HIGH activates output |
| A4 / SDA | LCD backpack SDA |
| A5 / SCL | LCD backpack SCL |
| D0 / D1 | Hardware UART / USB diagnostics, separate from the STM3 link |

![LCD showing an FSR assistance event above the 4x4 keypad](images/lcd-keypad.jpg)

*The LCD shows `ASSIST R:1` and `FSR DETECTED`; the keypad below provides weight entry and the D-key request.*

The LCD probe tries `0x27` and `0x3F` before scanning the PCF8574 address range. Check the actual row/column order of the keypad connector. Use a buzzer circuit compatible with the on/off control output.

## Laptop connection

Connect the laptop to **STM2's ST-LINK USB port** using a data-capable cable. STM2 USART2 TX on PA2 reaches the ST-LINK Virtual COM Port at **115200 / 8N1**. If multiple ST-LINK boards are connected, identify STM2's COM port. Close any serial monitor that holds that port before connecting the dashboard.
