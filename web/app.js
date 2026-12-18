const startButton = document.getElementById("start-button");
const stopButton = document.getElementById("stop-button");
const scanStatus = document.getElementById("scan-status");
const angleValue = document.getElementById("angle-value");
const radarCanvas = document.getElementById("radar-canvas");
const distanceValue = document.getElementById("distance-value");
const contactValue = document.getElementById("contact-value");
const sweepValue = document.getElementById("sweep-value");
const removeButton = document.getElementById("remove-obstacle-button");
const alertInput = document.getElementById("alert-input");
const applyAlertButton =document.getElementById("apply-alert-button");
const settingsMessage = document.getElementById("settings-message");
const minAngleInput = document.getElementById("min-angle-input");
const maxAngleInput = document.getElementById("max-angle-input");
const connectionStatus = document.getElementById("connection-status");
const commandStatus = document.getElementById("command-status");
const ctx = radarCanvas.getContext("2d");
const scale = 3;

radarCanvas.width = 600 * scale;
radarCanvas.height = 320 * scale;

ctx.scale(scale, scale);
const mode = document.getElementById("mode-label");
let settingsInitialized = false;
const hits = new Map();
let shownAngle = null; // tarayıcının animasyon sırasında gösterdiği açıdır.
let frameId;
let sweepDirection = 1;
let previousAngle = null; // 	Önceki açıyı saklar.
let previousDirection = 0;// 	Önceki hareket yönünü saklar.
let sweepNumber = 0; // 	Tarama geçişlerini sayar.

if(isSimulation)
{
    mode.textContent = "Mod: Simülasyon";
}
else
{
    mode.textContent ="Mod: Cihaz";
    removeButton.hidden = !isSimulation;
    minAngleInput.min = "30";
    minAngleInput.max = "150";
    maxAngleInput.min = "30";
    maxAngleInput.max = "150";
}


startButton.addEventListener("click", async function(){
    commandStatus.textContent ="";

    try 
    {
        const state =await transport.setScanRunning(true);
        renderState(state);

    } 
    catch (error) 
    {
        console.error("başlat komutu hatası: ", error);
        commandStatus.textContent = "Başlat komutunun sonucu doğrulanamadı.";
        
    }
});

stopButton.addEventListener("click", async function(){
    commandStatus.textContent = "";

    try 
    {
        const state = await transport.setScanRunning(false);
        renderState(state);

    }
     catch (error) 
    {
        console.error("durdur komutu hatası: ", error)
        commandStatus.textContent = "Durdur komutunun sonucu doğrulanamadı.";
    }
});

removeButton.addEventListener("click",function(){
    removeFirstObstacle();
    removeButton.disabled = true;
});


applyAlertButton.addEventListener("click", async function () {
    commandStatus.textContent = "";
    settingsMessage.textContent = "";
    try
    {
    const result = await  transport.applySettings({
        minAngle: Number(minAngleInput.value),
        maxAngle: Number(maxAngleInput.value),
        alertCm: Number(alertInput.value)
    });

    if (result.error) {
        settingsMessage.textContent = result.error;
        return;
    }

    settingsMessage.textContent = "Ayarlar güncellendi.";
    renderState(result);
    }
    catch(error)
    {
        console.error("Ayar komutu hatası:", error);
        commandStatus.textContent =
            "Ayar komutunun sonucu doğrulanamadı.";
    }
});






function showConnectionStatus (isConnected)
{
    if(isConnected)
    {
        connectionStatus.textContent = "Veri Durumu: Güncel";
        connectionStatus.className = "text-success";
    }
    else
    {
        connectionStatus.textContent = "Veri Alınamıyor - Son Görüntü Güncel Değil";
        connectionStatus.className ="text-danger";

    }
}



function getVisibleSample(state) {
    if (!state.running) {
        return null;
    }

    let latestSample = null;

    state.samples.forEach(function (sample) {
        if (latestSample === null || sample.seq > latestSample.seq) {
            latestSample = sample;
        }
    });

    if (latestSample === null || latestSample.distanceCm === null) {
        return null;
    }

    const angleDifference =Math.abs(latestSample.angle - state.angle);

    if (angleDifference > 5) {
        return null;
    }

    return latestSample;
}

function getContact(sample) {
    if (!sample) {
        return "Yok";
    }

    if (sample.angle < 85) {
        return "Sağ";
    }

    if (sample.angle > 95) {
        return "Sol";
    }

    return "Ön";
}


function updateSweep(state) {

    if (!state.running) {
        previousAngle = null;
        return;
    }

    if (previousAngle === null) {
        sweepNumber = 1;
        previousDirection = 0;
    }
    else if (state.angle !== previousAngle) {

        const direction =
            Math.sign(state.angle - previousAngle);

        if (previousDirection !== 0 &&
            direction !== previousDirection) {

            sweepNumber++;
        }

        previousDirection = direction;
    }

    previousAngle = state.angle;

    sweepValue.textContent =
        String(sweepNumber).padStart(3, "0");
}


function drawRangeRing(distanceCm){
    const radius = distanceCm / 150 * 260;
    ctx.beginPath();
    ctx.arc(300, 300, radius, Math.PI, 2 * Math.PI);
    ctx.stroke();
    ctx.fillStyle = "#b5c99a";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(distanceCm + " cm", 300 + radius, 315);
}

function drawAlertRing(alertCm) {
    const radius = alertCm / 150 * 260;

    ctx.save();

    ctx.strokeStyle = "#93daff";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);

    ctx.beginPath();
    ctx.arc(300, 300, radius, Math.PI, 2 * Math.PI);
    ctx.stroke();

    ctx.restore();
}

function drawAngleGuides() {
    ctx.save();

    drawRay(0, 0, 150, "#466554", 0.8);
    drawRay(180, 0, 150, "#466554", 0.8);

    for (let angle = 30; angle < 180; angle += 30) {
        drawRay(angle, 0, 150, "#31503e", 0.7);
    }

    ctx.restore();
}

function drawAngleTicks() {
    ctx.save();

    for (let angle = 0; angle <= 180; angle += 2) {
        if (angle % 10 === 0) {
            drawRay(angle, 151, 154, "#a5beaa", 1.5);
        } else {
            drawRay(angle, 151, 152.5, "#587664", 1);
        }
    }

    ctx.restore();
}

function drawAngleLabels() {
    ctx.save();

    ctx.fillStyle = "#b5c99a";
    ctx.font = "13px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const labelRadius = 282;

    for (let angle = 0; angle <= 180; angle += 30) {

        const radians = angle * Math.PI / 180;

        const x = 300 + labelRadius * Math.cos(radians);
        const y = 300 - labelRadius * Math.sin(radians);

        ctx.fillText(angle + "°", x, y);
    }

    ctx.restore();
}


function drawRay(angle, fromCm, toCm, color, width) {
    const radians = angle * Math.PI / 180;

    const dx = Math.cos(radians) * 260 / 150;
    const dy = -Math.sin(radians) * 260 / 150;

    ctx.strokeStyle = color;
    ctx.lineWidth = width;

    ctx.beginPath();

    ctx.moveTo(
        300 + fromCm * dx,
        300 + fromCm * dy
    );

    ctx.lineTo(
        300 + toCm * dx,
        300 + toCm * dy
    );

    ctx.stroke();
}

function animateRadar(state) {
    cancelAnimationFrame(frameId);

    if (!state.running ||
        shownAngle === null ||
        Math.abs(state.angle - shownAngle) > 8) {

        shownAngle = state.angle;
        sweepDirection = 1;
    }

    const from = shownAngle;
    const difference = state.angle - from;

    if (difference !== 0) {
        sweepDirection = Math.sign(difference);
    }

    const start = performance.now();

    function frame() {
        const elapsed = performance.now() - start;

        const progress = Math.min(elapsed / 200, 1);

        shownAngle = from + difference * progress;
        const displayAngle = String(Math.round(shownAngle));

        if (angleValue.textContent !== displayAngle) {
            angleValue.textContent = displayAngle;
        }

        drawRadar(state);
        drawAlertRing(state.settings.alertCm);

        if (state.running && elapsed < 2100) {
            frameId = requestAnimationFrame(frame);
        }
    }

    frame();
}

function drawTrail(angle, settings) {
    ctx.save();

    for (let i = 1; i <= 12; i++) {

        const a = angle - i * sweepDirection;

        if (a < settings.minAngle || a > settings.maxAngle) {
            break;
        }

        ctx.globalAlpha = (13 - i) / 24;

        drawRay(a, 0, 150, "#39ff83", 3);
    }

    ctx.restore();
}

function drawRadar(state) {
    ctx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);

    ctx.strokeStyle = "#456b50";
    ctx.lineWidth = 1;

    drawAngleGuides();
    drawRangeRing(50);
    drawRangeRing(100);
    drawRangeRing(150);
    drawAngleTicks();
    drawAngleLabels();

    if (!state.running) {
        hits.clear();
        return;
    }

    const now = performance.now();

    drawTrail(shownAngle, state.settings);

    state.samples.forEach(function (sample) {

        const angle = sample.angle;

        let hit = hits.get(angle);

        if (sample.distanceCm !== null && sample.seq !== hit?.seq) {
            hit = {
                seq: sample.seq,
                cm: sample.distanceCm,
                time: now
            };

            hits.set(angle, hit);
        }

        drawRay(angle, 0, 150, "#20994c", 1);

        if (!hit) {
            return;
        }

        const opacity = 1 - (now - hit.time) / 2000;

        if (opacity <= 0) {
            return;
        }

        ctx.globalAlpha = opacity;

        const isNear = hit.cm <= state.settings.alertCm;

        const color = isNear ? "#ff473d" : "#ff952f";

        const width = isNear ? 3 : 2;

        drawRay(angle, hit.cm, 150, color, width);

        ctx.globalAlpha = 1;
        });

        ctx.save();

        ctx.shadowColor = "#44ff88";
        ctx.shadowBlur = 8;

        drawRay(shownAngle, 0, 150, "#aaffbb", 2);

        ctx.restore();
    }
pollState();

function renderState(state) {

        if (!settingsInitialized) {
            minAngleInput.value = state.settings.minAngle;
            maxAngleInput.value = state.settings.maxAngle;
            alertInput.value = state.settings.alertCm;
        
            settingsInitialized = true;
        }


        if (state.running == true)
        {
            scanStatus.textContent ="Durum: Çalışıyor";

        }
        else
        {
            scanStatus.textContent = "Durum: Durduruldu";
        }
        

        const visibleSample = getVisibleSample(state);

        contactValue.textContent = getContact(visibleSample);

        updateSweep(state);

        if (visibleSample === null) {
            distanceValue.textContent = "—";
        } else {
            distanceValue.textContent =
                visibleSample.distanceCm.toFixed(1) + " cm";
        }
        
        animateRadar(state);

}


async function refreshState() {
    const state = await transport.getState();
    renderState(state);
    showConnectionStatus(true);
}


async function pollState() {
    try {
        await refreshState();
    } catch (error) {
        console.error("Durum okunamadı:", error);
        showConnectionStatus(false);
    } finally {
        setTimeout(pollState, 200);
    }
}