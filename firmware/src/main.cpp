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

const int trigPin = 21;
const int echoPin = 47;
const int servoPin = 14;

unsigned long lastMeasurementMs = 0;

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



float readDistanceCm() {
    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);

    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);
    digitalWrite(trigPin, LOW);

    const unsigned long durationUs =
        pulseIn(echoPin, HIGH, 30000);

    if (durationUs == 0) {
        return -1.0f;
    }

    return durationUs * 0.0343f / 2.0f;
}



void testServo() {
    const bool ready = ledcAttach(servoPin, 50, 12);

    if (!ready) {
        Serial.println("Servo sinyali baslatilamadi.");
        return;
    }

    Serial.println("Servo denemesi basliyor.");

    ledcWrite(servoPin, 307);  // Orta konum
    delay(800);
    
    ledcWrite(servoPin, 266);  // Ortanın bir tarafı
    delay(800);
    
    ledcWrite(servoPin, 307);  // Tekrar orta
    delay(800);
    
    ledcWrite(servoPin, 348);  // Ortanın diğer tarafı
    delay(800);
    
    ledcWrite(servoPin, 307);  // Son konum: orta
    delay(800);
    
    ledcDetach(servoPin);
    pinMode(servoPin, OUTPUT);
    digitalWrite(servoPin, LOW);

    Serial.println("Servo denemesi bitti.");
}




void setup() {
    Serial.begin(115200);
    pinMode(trigPin, OUTPUT);
    digitalWrite(trigPin, LOW);
    pinMode(echoPin, INPUT);
    delay(1000);
    testServo();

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

    const unsigned long now = millis();

    if (now - lastMeasurementMs >= 500) {
        lastMeasurementMs = now;

        const float distanceCm = readDistanceCm();

        if (distanceCm < 0) {
            Serial.println("Olcum alinamadi.");
        } else {
            Serial.print("Mesafe: ");
            Serial.print(distanceCm, 1);
            Serial.println(" cm");
        }
    }

    delay(2);
}