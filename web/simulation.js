const samples = new Map();
const obstacles = [
    { angle: 60, distanceCm: 40, active: true },
    { angle: 115, distanceCm: 95 , active: true},
    {angle:90, distanceCm:50, active: true}
];

let isRunning = false; // isrunning Taramanın çalışma durumuna verdiğimiz isim.
let minAngle = 30;
let maxAngle = 150;
let currentAngle = minAngle;
let direction = 1 ;// hareket yönünü tutacak: 1 açıyı artır, -1 açıyı azalt
let alertCm = 50;
let measurementSeq = 0;
const stepDegrees = 1;
const obstacleHalfWidth = 5;




function getSimulatedDistance(angle) {
    let distance = null;

    obstacles.forEach(function (obstacle) {

        const angleDifference = Math.abs(angle - obstacle.angle);

        if (obstacle.active && angleDifference <= obstacleHalfWidth) {
            distance = obstacle.distanceCm;
        }
    });

    return distance;
}


function measureCurrentAngle()
{
   
    const measuredDistance = getSimulatedDistance(currentAngle);
    measurementSeq = measurementSeq + 1;

    samples.set(currentAngle, {
        angle: currentAngle,
        distanceCm: measuredDistance,
        seq: measurementSeq
    });
    

}




function getState() {
    const sampleList = [];


    samples.forEach(function (sample) {
        sampleList.push({
            angle: sample.angle,
            distanceCm: sample.distanceCm,
            seq: sample.seq
        });
    });

    return {
        running: isRunning,
        angle: currentAngle,
        settings: {
            minAngle: minAngle,
            maxAngle: maxAngle,
            alertCm: alertCm
        },
        samples: sampleList
    };
}






function setScanRunning(running) {
    if (isRunning === running) {
        return getState();
    }

    isRunning = running;

    if (isRunning) {
        samples.clear();
        currentAngle = minAngle;
        direction = 1;
        measureCurrentAngle();
    }

    return getState();
}




function validateSettings(settings) {
    if (settings === null || typeof settings !== "object" || Array.isArray(settings)) {
        return "Ayarlar bir nesne olarak gönderilmeli.";
    }
    const newMinAngle = settings.minAngle;
    const newMaxAngle = settings.maxAngle;
    const newAlertCm = settings.alertCm;

    if (
        !Number.isInteger(newMinAngle) ||
        newMinAngle < 20 ||
        newMinAngle > 160
    ) {
        return "Alt açı için 20–160 arasında bir tam sayı gir.";
    }

    if (
        !Number.isInteger(newMaxAngle) ||
        newMaxAngle < 20 ||
        newMaxAngle > 160
    ) {
       return "Üst açı için 20–160 arasında bir tam sayı gir.";
    }

    if (newMaxAngle - newMinAngle < 10) {
       return "Üst açı, alt açıdan en az 10° büyük olmalı.";
    }

    if (
        !Number.isInteger(newAlertCm) ||
        newAlertCm < 5 ||
        newAlertCm > 150
    ) {

        return "Uyarı mesafesi için 5–150 arasında bir tam sayı gir.";
    }

    return null;
}



function applySettings(settings) {
    const errorMessage = validateSettings(settings);

    if (errorMessage !== null) {
        return { error: errorMessage };
    }

    // Geçerli ayarları burada uygula.
    minAngle = settings.minAngle;
    maxAngle = settings.maxAngle;
    alertCm = settings.alertCm;

    currentAngle =minAngle;
    direction = 1;
    samples.clear();

    if(isRunning)
    {
        measureCurrentAngle();
    }

    return getState();
}



function advanceScan() {
    if (!isRunning) {
        return getState();
    }

    if(isRunning )
        {
            currentAngle += stepDegrees * direction;
            
            if(currentAngle >= maxAngle)
                {
                    currentAngle = maxAngle;
                    direction = -1;
                }
                else if (currentAngle<=minAngle)
                {
                    currentAngle = minAngle;
                    direction = 1;
                }
                
                measureCurrentAngle();
              
        }
     

    return getState();
}


function removeFirstObstacle() {
    obstacles[0].active = false;
}
