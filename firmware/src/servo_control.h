#pragma once 


// 	Servo sinyalini başlatır ve başarılı olup olmadığını bildirir 
bool beginServo();
// 	İstenen açı için motor sinyali üretir.
void writeServoAngle(int angle);
// 	Motor kontrol sinyalini kapatır.
void endServo();
