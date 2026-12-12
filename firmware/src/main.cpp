#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>

const char wifiName[] = "Radar-ESP32";
const char wifiPassword[] = "Radar12345";
WebServer server(80);

void handleRoot() {
    server.send(200, "text/plain; charset=utf-8", "Merhaba! Bu cevap ESP32'den geldi...");
}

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

    WiFi.mode(WIFI_AP);

    bool apStarted = WiFi.softAP(wifiName, wifiPassword);

    if (apStarted) {
        Serial.println("Wi-Fi agi hazir.");
        Serial.print("Ag adi: ");
        Serial.println(wifiName);
        Serial.print("ESP32 IP adresi: ");
        Serial.println(WiFi.softAPIP());
        server.on("/", HTTP_GET, handleRoot);
        server.begin();
        Serial.println("HTTP sunucusu hazir.");

    } else {
        Serial.println("Wi-Fi agi baslatilamadi.");
    }
}

void loop() {
    server.handleClient();
    delay(2);
}