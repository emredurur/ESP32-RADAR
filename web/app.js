const startButton = document.getElementById("start-button");
const stopButton = document.getElementById("stop-button");
const scanStatus = document.getElementById("scan-status");
const angleValue = document.getElementById("angle-value");
const radarCanvas = document.getElementById("radar-canvas");
const ctx = radarCanvas.getContext("2d");
const distanceValue = document.getElementById("distance-value");
const samples = new Map();
const removeButton = document.getElementById("remove-obstacle-button");
const alertInput = document.getElementById("alert-input");
const applyAlertButton =document.getElementById("apply-alert-button");
const settingsMessage = document.getElementById("settings-message");
const minAngleInput = document.getElementById("min-angle-input");
const maxAngleInput = document.getElementById("max-angle-input");


let isRunning = false; // isrunning Taramanın çalışma durumuna verdiğimiz isim.
let minAngle = 30;
let maxAngle = 150;
let currentAngle = minAngle;
let direction = 1 ;// hareket yönünü tutacak: 1 açıyı artır, -1 açıyı azalt
let alertCm = 50;


startButton.addEventListener("click", function(){
    if (isRunning) {
        return;
    }

    isRunning = true;
    scanStatus.textContent = "Durum: Çalışıyor ";
    measureAndDraw();
});

stopButton.addEventListener("click", function(){
    isRunning = false;
    scanStatus.textContent = "Durum: Durduruldu";
});

removeButton.addEventListener("click",function(){
    obstacles[0].active = false;
    removeButton.disabled = true;
});

applyAlertButton.addEventListener("click", function () {
    const newMinAngle = Number(minAngleInput.value);
    const newMaxAngle = Number(maxAngleInput.value);
    const newAlertCm = Number(alertInput.value);

    if (
        !Number.isInteger(newMinAngle) ||
        newMinAngle < 20 ||
        newMinAngle > 160
    ) {
        settingsMessage.textContent = "Alt açı için 20–160 arasında bir tam sayı gir.";
        return;
    }

    if (
        !Number.isInteger(newMaxAngle) ||
        newMaxAngle < 20 ||
        newMaxAngle > 160
    ) {
        settingsMessage.textContent = "Üst açı için 20–160 arasında bir tam sayı gir.";
        return;
    }

    if (newMaxAngle - newMinAngle < 10) {
        settingsMessage.textContent = "Üst açı, alt açıdan en az 10° büyük olmalı.";
        return;
    }

    if (
        !Number.isInteger(newAlertCm) ||
        newAlertCm < 5 ||
        newAlertCm > 150
    ) {
        settingsMessage.textContent = "Uyarı mesafesi için 5–150 arasında bir tam sayı gir.";
        return;
    }

    minAngle = newMinAngle;
    maxAngle = newMaxAngle;
    alertCm = newAlertCm;
    
    currentAngle = minAngle;
    direction = 1;
    
    samples.clear();
    
    angleValue.textContent = currentAngle;
    distanceValue.textContent = "—";
    
    settingsMessage.textContent = "Ayarlar güncellendi.";
    if (isRunning) {
        measureAndDraw();
    } else {
        drawRadar(currentAngle);
    }

});




setInterval(function(){
        if(isRunning )
        {
            currentAngle = currentAngle + 5 * direction;
            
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
                
                measureAndDraw();
        }
     

},300);




function drawRadar(angle){
    ctx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
    ctx.strokeStyle = "#495057";
    ctx.lineWidth = 1;
    drawRangeRing(50);
    drawRangeRing(100);
    drawRangeRing(150);
    const radians = angle * Math.PI / 180;
    const endX = 300 + 260 * Math.cos(radians);
    const endY = 300 - 260 * Math.sin(radians);

    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(300, 300);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    samples.forEach(function (distanceCm, angle) {
        // Mesafe null değilse bu noktayı çiz.
        if(distanceCm !== null)
        {
            drawObstacle(angle,distanceCm);
        }
    });
}


const obstacles = [
    { angle: 60, distanceCm: 40, active: true },
    { angle: 115, distanceCm: 95 , active: true}
];

drawRadar(currentAngle);

function drawObstacle(angle, distanceCm) {
    // Konumu hesapla, ardından noktayı çiz.
    const radians = angle * Math.PI / 180;
    const radius = distanceCm / 150 * 260;
    const x = 300 + radius * Math.cos(radians);
    const y = 300 - radius * Math.sin(radians);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    //ctx.fillStyle = "#f59e0b";
    if(distanceCm <= alertCm)
    {
        ctx.fillStyle = "#ef4444";
    }
    else 
    {
        ctx.fillStyle = "#22c55e";
    }
    ctx.fill();
}

function drawRangeRing(distanceCm){
    const radius = distanceCm / 150 * 260;
    ctx.beginPath();
    ctx.arc(300, 300, radius, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#adb5bd";
    ctx.font = "12px sans-serif";
    ctx.fillText(distanceCm + " cm", 306, 300 - radius - 6);
}


function getSimulatedDistance(angle) {
    let distance = null;

    obstacles.forEach(function (obstacle) {
        if (obstacle.angle === angle && obstacle.active) {
            distance = obstacle.distanceCm;
        }
    });

    return distance;
}




function measureAndDraw() {
    angleValue.textContent = currentAngle;

    const measuredDistance = getSimulatedDistance(currentAngle);
    samples.set(currentAngle, measuredDistance);

    if (measuredDistance === null) {
        distanceValue.textContent = "—";
    } else {
        distanceValue.textContent = measuredDistance + " cm";
    }

    drawRadar(currentAngle);
}
