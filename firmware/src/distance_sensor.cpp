 //  Bu fonksiyonların nasıl çalıştığını içerir. Mesafe ölçümü

#include <Arduino.h>
#include "distance_sensor.h"

const int trigPin = 21;
const int echoPin = 47;

void beginDistanceSensor()
{
    pinMode(trigPin,OUTPUT);
    digitalWrite(trigPin,LOW);
    pinMode(echoPin,INPUT);

}


float readDistanceCm() {
    digitalWrite(trigPin, LOW);
    delayMicroseconds(2);

    digitalWrite(trigPin, HIGH);
    delayMicroseconds(10);
    digitalWrite(trigPin, LOW);

    const unsigned long durationUs =
        pulseIn(echoPin, HIGH, 15000);

    if (durationUs == 0) {
        return -1.0f;
    }

    return durationUs * 0.0343f / 2.0f;
}
