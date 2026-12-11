#include <Arduino.h>

void setup() {
    Serial.begin(115200);
}

void loop() {
    Serial.println("Radar ESP32: program calisiyor");
    delay(1000);
}