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