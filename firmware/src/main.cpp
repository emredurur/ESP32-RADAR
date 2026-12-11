#include <Arduino.h>

void setup() {
    Serial.begin(115200);
    delay(1000);

    Serial.println("--- Kart bilgileri ---");

    Serial.print("Islemci: ");
    Serial.println(ESP.getChipModel());

    Serial.print("Flash (MiB): ");
    Serial.println(ESP.getFlashChipSize() / (1024.0 * 1024.0), 2);

    Serial.print("PSRAM bulundu: ");
    Serial.println(psramFound());
    

    Serial.print("PSRAM (MiB): ");
    Serial.println(ESP.getPsramSize() / (1024.0 * 1024.0), 2);
}

void loop() {
    Serial.println("Radar ESP32: program calisiyor");
    delay(1000);
}