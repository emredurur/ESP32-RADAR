// Modülün kullanılabilecek fonksiyonlarını bildirir.

#pragma once 

void beginDistanceSensor();

// Santimetre döndürür; ölçüm alınamazsa -1 döndürür.
float readDistanceCm();