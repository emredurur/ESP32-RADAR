// Motor kontrolü

#include <Arduino.h>
#include "servo_control.h"

const int servoPin = 14;

bool beginServo() {
    return ledcAttach(servoPin, 50, 12);
}

void writeServoAngle(int angle) {
    const long pulseUs = map(angle, 0, 180, 500, 2500);

    const unsigned long duty =
        pulseUs * 4096UL / 20000UL;

    ledcWrite(servoPin, duty);
}

void endServo() {
    ledcDetach(servoPin);
    pinMode(servoPin, OUTPUT);
    digitalWrite(servoPin, LOW);
}