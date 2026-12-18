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
const alertValue = document.getElementById("alert-value");
const alertPreview = document.getElementById("alert-preview");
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
let lastRadarState = null;
let previewAlertCm = null;
const hits = new Map();
const hitLifetimeMs = 2000;
const alertPanel = document.getElementById("alert-panel");
const alertTitle = document.getElementById("alert-title");
const alertDetail = document.getElementById("alert-detail");
const alertBar = document.getElementById("alert-bar");
let lastSeenSeq = null;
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


function updateAlertControl(appliedCm) {
    // Uygulanan değer seçtiğimiz eşikle eşleşince önizleme biter.
    if (previewAlertCm === appliedCm) previewAlertCm = null;
    const cm = previewAlertCm ?? appliedCm;
    if (alertInput.valueAsNumber !== cm) alertInput.value = cm;
    const text = cm + " cm";
    if (alertValue.value !== text) alertValue.value = text;
    alertInput.setAttribute("aria-valuetext", text);
    alertPreview.hidden = previewAlertCm === null;
}

alertInput.addEventListener("input", function () {
    if (!lastRadarState) return;
    previewAlertCm = alertInput.valueAsNumber;
    settingsMessage.textContent = "";
    updateAlertControl(lastRadarState.settings.alertCm);
    // Yeni ölçüm almadan mevcut görüntüyü seçilen eşikle tekrar çiz.
    paintRadar(lastRadarState);
});

applyAlertButton.addEventListener("click", async function () {
    commandStatus.textContent = "";
    settingsMessage.textContent = "";
    try
    {
    const result = await  transport.applySettings({
        minAngle: Number(minAngleInput.value),
        maxAngle: Number(maxAngleInput.value),
        alertCm: alertInput.valueAsNumber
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
        cancelAnimationFrame(frameId);
        lastRadarState = null;
        alertInput.disabled = true;
        hits.clear();
        lastSeenSeq = null;
        showReadings(null, 0);
        showPanel("idle", "Veri alınamıyor", "Ölçüm bekleniyor", 0);

    }
}



// Aynı ölçüm tekrar geldiğinde iki saniyelik süreyi yeniden başlatma.
function recordHits(state) {
    if (!state.running) {
        hits.clear();
        lastSeenSeq = 0;
        return;
    }

    const newestSeq = Math.max(0, ...state.samples.map(sample => sample.seq));
    if (lastSeenSeq === null || newestSeq < lastSeenSeq) {
        // Devam eden taramaya katılınca eski açıları yeni ölçüm sayma.
        hits.clear();
        lastSeenSeq = newestSeq - 1;
    }

    const now = performance.now();
    for (const sample of state.samples) {
        if (sample.seq <= lastSeenSeq || sample.distanceCm === null) continue;
        hits.set(sample.angle, {
            angle: sample.angle,
            seq: sample.seq,
            cm: sample.distanceCm,
            time: now
        });
    }
    lastSeenSeq = newestSeq;
}

function showReadings(hit, alertCm) {
    const level = !hit ? "" : hit.cm <= alertCm ? "near" : "far";
    const distance = hit ? hit.cm.toFixed(1) + " cm" : "—";
    const side = getContact(hit);

    if (distanceValue.textContent !== distance) distanceValue.textContent = distance;
    if (contactValue.textContent !== side) contactValue.textContent = side;
    if (distanceValue.dataset.level !== level) {
        distanceValue.dataset.level = level;
        contactValue.dataset.level = level;
    }
}

function showPanel(level, title, detail, remaining) {
    if (alertPanel.dataset.level !== level) alertPanel.dataset.level = level;
    if (alertTitle.textContent !== title) alertTitle.textContent = title;
    if (alertDetail.textContent !== detail) alertDetail.textContent = detail;
    alertBar.style.transform = "scaleX(" + remaining + ")";
}

function updateAlertPanel(latest, latestNear, now) {
    // Yakın engelin uyarısı sürüyorsa uzak ölçüm onu bastırmasın.
    const hit = latestNear ?? latest;
    if (!hit) {
        showPanel("clear", "Engel yok", "Son 2 sn içinde algılama yok", 0);
        return;
    }
    const remaining = 1 - (now - hit.time) / hitLifetimeMs;
    const detail = getContact(hit) + " · " + hit.cm.toFixed(1) + " cm · Son 2 sn";
    if (latestNear) {
        showPanel("near", "Yakın engel", detail, remaining);
    } else {
        showPanel("far", "Uzak engel", detail, remaining);
    }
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

        paintRadar(state);

        if (state.running && elapsed < hitLifetimeMs + 100) {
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

function paintRadar(state) {
    const alertCm = alertInput.valueAsNumber;
    drawRadar(state, alertCm);
    drawAlertRing(alertCm);
}

function drawRadar(state, alertCm) {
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
        showReadings(null, alertCm);
        showPanel("idle", "Tarama durdu", "Ölçüm bekleniyor", 0);
        return;
    }

    const now = performance.now();
    let latest = null;
    let latestNear = null;

    drawTrail(shownAngle, state.settings);

    state.samples.forEach(function (sample) {

        const angle = sample.angle;

        const hit = hits.get(angle);

        drawRay(angle, 0, 150, "#20994c", 1);

        if (!hit) {
            return;
        }

        const opacity = 1 - (now - hit.time) / hitLifetimeMs;

        if (opacity <= 0) {
            hits.delete(angle);
            return;
        }

        ctx.globalAlpha = opacity;

        const isNear = hit.cm <= alertCm;
        if (!latest || hit.seq > latest.seq) latest = hit;
        if (isNear && (!latestNear || hit.seq > latestNear.seq)) latestNear = hit;

        const color = isNear ? "#ff473d" : "#ff952f";

        const width = isNear ? 3 : 2;

        drawRay(angle, hit.cm, 150, color, width);

        ctx.globalAlpha = 1;
    });

    showReadings(latest, alertCm);
    updateAlertPanel(latest, latestNear, now);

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
            settingsInitialized = true;
        }

        lastRadarState = state;
        alertInput.disabled = false;
        updateAlertControl(state.settings.alertCm);

        if (state.running == true)
        {
            scanStatus.textContent ="Durum: Çalışıyor";

        }
        else
        {
            scanStatus.textContent = "Durum: Durduruldu";
        }
        

        recordHits(state);
        updateSweep(state);
        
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
