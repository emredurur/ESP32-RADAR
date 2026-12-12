#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>

const char wifiName[] = "Radar-ESP32";
const char wifiPassword[] = "Radar12345";
WebServer server(80);
bool isRunning = false;
int currentAngle = 30;
int minAngle = 30;
int maxAngle = 150;
int alertCm = 50;

void handleRoot() {
    server.send(200, "text/plain; charset=utf-8", "Merhaba! Bu cevap ESP32'den geldi...");
}


void handleState(){

    JsonDocument doc;
    doc["running"] = isRunning;
    doc["angle"] = currentAngle;
    doc["settings"]["minAngle"] = minAngle;
    doc["settings"]["maxAngle"] = maxAngle;
    doc["settings"]["alertCm"] = alertCm;
    doc["samples"].to<JsonArray>();

    String responseText;
    serializeJson(doc,responseText);
    server.send(200, "application/json", responseText);

}


void handleScan() {
    JsonDocument doc;

    DeserializationError error =
        deserializeJson(doc, server.arg("plain"));

    if (error) {
        server.send(
            400,
            "application/json",
            R"({"error":"Gecersiz JSON"})"
        );
        return;
    }

    if (!doc["running"].is<bool>()) {
        server.send(
            400,
            "application/json",
            R"({"error":"running true veya false olmali"})"
        );
        return;
    }

    isRunning = doc["running"].as<bool>();

    handleState();
}


void handleSettings() {
    JsonDocument doc;

    DeserializationError error =
        deserializeJson(doc, server.arg("plain"));

    if (error) {
        server.send(400, "application/json",
                    R"({"error":"Gecersiz JSON"})");
        return;
    }

    if (!doc["minAngle"].is<int>() ||
        !doc["maxAngle"].is<int>() ||
        !doc["alertCm"].is<int>()) {
        server.send(400, "application/json",
                    R"({"error":"Tum ayarlar tam sayi olmali"})");
        return;
    }

    const int newMinAngle = doc["minAngle"].as<int>();
    const int newMaxAngle = doc["maxAngle"].as<int>();
    const int newAlertCm = doc["alertCm"].as<int>();

    if (newMinAngle < 20 || newMinAngle > 160 ||
        newMaxAngle < 20 || newMaxAngle > 160 ||
        newMaxAngle - newMinAngle < 10) {
        server.send(400, "application/json",
                    R"({"error":"Acilar 20-160 arasinda, ust aci en az 10 derece buyuk olmali"})");
        return;
    }

    if (newAlertCm < 5 || newAlertCm > 150) {
        server.send(400, "application/json",
                    R"({"error":"Uyari mesafesi 5-150 cm arasinda olmali"})");
        return;
    }

    minAngle = newMinAngle;
    maxAngle = newMaxAngle;
    alertCm = newAlertCm;
    currentAngle = minAngle;

    handleState();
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
        server.on("/api/state", HTTP_GET, handleState);
        server.on("/api/scan", HTTP_POST, handleScan);
        server.on("/api/settings", HTTP_POST, handleSettings);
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