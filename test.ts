// Test suite for Acebott MakeCode extension
// A smaller subset of calls is tested to stay within flash memory size limits.

// LED Modules
Acebott.setLedBrightness(AnalogWritePin.P0, 50);
Acebott.setLed(DigitalWritePin.P1, SwitchStatus.ON);

// Servo Modules
Acebott.Servo_IIC(Servos.Servo1, 90);

// Basic Sensors
let photoValue = Acebott.Photoresistance(AnalogReadPin.P0);
let isPressed = Acebott.isButtonPressed(DigitalReadPin.P0);

// OLED Screen Modules
Acebott.oledShowString("OLED Test", 0, 0);

// BMP280 Barometric Pressure Sensor
let bmpTemp = Acebott.bmp280GetTemperature();
let bmpPress = Acebott.bmp280GetPressure();
