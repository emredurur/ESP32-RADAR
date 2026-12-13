#include <Arduino.h>
#include <WiFi.h>
#include <WebServer.h>
#include <ArduinoJson.h>
#include <LittleFS.h>

const char wifiName[] = "Radar-ESP32";
const char wifiPassword[] = "Radar12345";
WebServer server(80);
bool fileSystemReady = false;
bool isRunning = false;
const int allowedMinAngle = 30;
const int allowedMaxAngle = 150;
int currentAngle = 75;
int minAngle = 75;
int maxAngle = 105;
int alertCm = 50;

const int trigPin = 21;
const int echoPin = 47;
const int servoPin = 14;


float latestDistanceCm = -1.0f;
struct RadarSample {
    bool measured = false;
    float distanceCm = -1.0f;
    unsigned long seq = 0;
};

RadarSample samples[181];
unsigned long measurementSeq = 0;

const int scanStepDegrees = 1;

const unsigned long servoStepWaitMs = 80;
const unsigned long servoStartWaitMs = 800;

bool waitingForFirstMeasurement = false;
int scanDirection = 1;

unsigned long lastServoStepMs = 0;
bool startScan();
void stopScan();

void handleRoot() {
    if (!fileSystemReady) {
        server.send(
            503,
            "text/plain; charset=utf-8",
            "Web dosya sistemi hazir degil."
        );
        return;
    }

    File page = LittleFS.open("/index.html", "r");

    if (!page) {
        server.send(
            404,
            "text/plain; charset=utf-8",
            "index.html bulunamadi."
        );
        return;
    }

    server.sendHeader("Cache-Control", "no-store");
    server.streamFile(page, "text/html; charset=utf-8");
    page.close();
}


void handleState(){

    JsonDocument doc;
    doc["running"] = isRunning;
    doc["angle"] = currentAngle;
    if (latestDistanceCm < 0) {
        doc["distanceCm"] = nullptr;
    } else {
        doc["distanceCm"] = latestDistanceCm;
    }
    doc["settings"]["minAngle"] = minAngle;
    doc["settings"]["maxAngle"] = maxAngle;
    doc["settings"]["alertCm"] = alertCm;
    JsonArray sampleList = doc["samples"].to<JsonArray>();

    for (int angle = 0; angle <= 180; angle++) {
        if (!samples[angle].measured) {
            continue;
        }

        JsonObject item = sampleList.add<JsonObject>();

        item["angle"] = angle;
        item["seq"] = samples[angle].seq;

        if (samples[angle].distanceCm < 0) {
            item["distanceCm"] = nullptr;
        } else {
            item["distanceCm"] = samples[angle].distanceCm;
        }
    }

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

    const bool requestedRunning = doc["running"].as<bool>();

    if (requestedRunning) {
        if (!startScan()) {
            server.send(
                500,
                "application/json",
                R"({"error":"Tarama baslatilamadi"})"
            );
            return;
        }
    } else {
        stopScan();
    }
    
    handleState();
}


void handleSettings() {

    if (isRunning) {
        server.send(
            400,
            "application/json",
            R"({"error":"Ayarlari degistirmeden once taramayi durdur"})"
        );
        return;
    }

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

    if (newMinAngle < allowedMinAngle || newMinAngle > allowedMaxAngle ||
        newMaxAngle < allowedMinAngle || newMaxAngle > allowedMaxAngle ||
        newMaxAngle - newMinAngle < 10) {
        server.send(400, "application/json",
            R"({"error":"Acilar izin verilen sinirlar icinde, aralik en az 10 derece olmali"})");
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



void setServoAngle(int angle) {
    if (angle < allowedMinAngle || angle > allowedMaxAngle) {
        Serial.println("Hedef aci izin verilen sinirlarin disinda.");
        return;
    }

    const long pulseUs = map(angle, 0, 180, 500, 2500);

    const unsigned long duty =
        pulseUs * 4096UL / 20000UL;

    ledcWrite(servoPin, duty);
    currentAngle = angle;
    latestDistanceCm = -1.0f;
}


bool startScan() {
    if (isRunning) {
        return true;
    }

    const bool ready = ledcAttach(servoPin, 50, 12);
    
    if (!ready) {
        Serial.println("Servo sinyali baslatilamadi.");
        return false;
    }

    for (int angle = 0; angle <= 180; angle++) {
        samples[angle].measured = false;
    }

    scanDirection = 1;
    isRunning = true;
    waitingForFirstMeasurement = true;

    setServoAngle(minAngle);
    lastServoStepMs = millis();

    Serial.println("Tarama basladi.");
    return true;
}


void stopScan() {
    if (isRunning) {
        ledcDetach(servoPin);
    }

    pinMode(servoPin, OUTPUT);
    digitalWrite(servoPin, LOW);

    isRunning = false;
}


void updateScan(unsigned long now) {
    if (!isRunning) {
        return;
    }

    const unsigned long waitMs =
    waitingForFirstMeasurement
        ? servoStartWaitMs
        : servoStepWaitMs;

    if (now - lastServoStepMs < waitMs) {
        return;
    }

    waitingForFirstMeasurement = false;

    latestDistanceCm = readDistanceCm();

    if (latestDistanceCm > 150.0f) {
        latestDistanceCm = -1.0f;
    }

    measurementSeq++;

    samples[currentAngle].measured = true;
    samples[currentAngle].distanceCm = latestDistanceCm;
    samples[currentAngle].seq = measurementSeq;

    if (currentAngle >= maxAngle) 
    {
        scanDirection = -1;
    } else if (currentAngle <= minAngle) 
    {
        scanDirection = 1;
    }

    int nextAngle = currentAngle + scanStepDegrees * scanDirection;

    if (nextAngle > maxAngle) {
        nextAngle = maxAngle;
    } else if (nextAngle < minAngle) {
        nextAngle = minAngle;
    }

    setServoAngle(nextAngle);
    lastServoStepMs = millis();
}


void setup() {
    Serial.begin(115200);
    pinMode(trigPin, OUTPUT);
    digitalWrite(trigPin, LOW);
    pinMode(echoPin, INPUT);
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


    fileSystemReady = LittleFS.begin(false);

    if (fileSystemReady) {
        Serial.println("Web dosya sistemi hazir.");
    } else {
        Serial.println("LittleFS acilamadi. Dosya sistemi yuklemesini kontrol et.");
    }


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
        if (fileSystemReady) {
            server.serveStatic(
                "/simulation.js", LittleFS, "/simulation.js", "no-store"
            );
        
            server.serveStatic(
                "/transport.js", LittleFS, "/transport.js", "no-store"
            );
        
            server.serveStatic(
                "/app.js", LittleFS, "/app.js", "no-store"
            );
        
            server.serveStatic(
                "/vendor/bootstrap.min.css",
                LittleFS,
                "/vendor/bootstrap.min.css",
                "no-store"
            );
        }
        server.begin();
        Serial.println("HTTP sunucusu hazir.");
    

    } else {
        Serial.println("Wi-Fi agi baslatilamadi.");
    }
}

void loop() {
    server.handleClient();

    const unsigned long now = millis();
    updateScan(now);

    delay(2);
}