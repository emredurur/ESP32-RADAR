// Tarama algoritması
#include <Arduino.h>
#include "scanner.h"
#include "servo_control.h"
#include "distance_sensor.h"



unsigned long measurementSeq = 0;
const int scanStepDegrees = 1;                
const unsigned long servoStepWaitMs = 80;
const unsigned long servoStartWaitMs = 800;
bool waitingForFirstMeasurement = false;
int scanDirection = 1;
unsigned long lastServoStepMs = 0;



void setServoAngle(ScanState& scanState,int angle) {
    if (angle < allowedMinAngle || angle > allowedMaxAngle) {
        Serial.println("Hedef aci izin verilen sinirlarin disinda.");
        return;
    }

    writeServoAngle(angle);

    scanState.currentAngle = angle;
    scanState.latestDistanceCm = -1.0f;
}



bool startScan(ScanState& scanState, int minAngle) 
{
    if (scanState.isRunning) {
        return true;
    }

    const bool ready = beginServo();
    
    if (!ready) {
        Serial.println("Servo sinyali baslatilamadi.");
        return false;
    }

    for (int angle = 0; angle <= 180; angle++) {
        scanState.samples[angle].measured = false;
    }

    scanDirection = 1;
    scanState.isRunning = true;
    waitingForFirstMeasurement = true;

    setServoAngle(scanState, minAngle);
    lastServoStepMs = millis();

    Serial.println("Tarama basladi.");
    return true;
}




void stopScan(ScanState& scanState) 
{
    if (scanState.isRunning) {
        endServo();
    }

    scanState.isRunning = false;
}


void updateScan(ScanState& scanState, unsigned long now, int minAngle, int maxAngle) 
{
    if (!scanState.isRunning) {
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

    scanState.latestDistanceCm = readDistanceCm();

    if (scanState.latestDistanceCm < 5.0f ||
        scanState.latestDistanceCm > 150.0f) {
        scanState.latestDistanceCm = -1.0f;
    }

    measurementSeq++;

    scanState.samples[scanState.currentAngle].measured =true;
    scanState.samples[scanState.currentAngle].distanceCm = scanState.latestDistanceCm;
    scanState.samples[scanState.currentAngle].seq = measurementSeq;

    if (scanState.currentAngle >= maxAngle) 
    {
        scanDirection = -1;
    } else if (scanState.currentAngle <= minAngle) 
    {
        scanDirection = 1;
    }

    int nextAngle = scanState.currentAngle + scanStepDegrees * scanDirection;

    if (nextAngle > maxAngle) {
        nextAngle = maxAngle;
    } else if (nextAngle < minAngle) {
        nextAngle = minAngle;
    }

    setServoAngle(scanState, nextAngle);
    lastServoStepMs = millis();
}
