// Tarama yapıları ve bildirimleri

#pragma once

struct RadarSample {
    bool measured = false;
    float distanceCm = -1.0f;
    unsigned long seq = 0;
};

struct ScanState {
    bool isRunning = false;
    int currentAngle = 75;
    float latestDistanceCm = -1.0f;
    RadarSample samples[181];
};

const int allowedMinAngle = 30;
const int allowedMaxAngle = 150;

bool startScan(ScanState& scanState, int minAngle);

void stopScan(ScanState& scanState);

void updateScan(ScanState& scanState, unsigned long now, int minAngle, int maxAngle);

