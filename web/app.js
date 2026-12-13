const startButton = document.getElementById("start-button");
const stopButton = document.getElementById("stop-button");
const scanStatus = document.getElementById("scan-status");
const angleValue = document.getElementById("angle-value");
const radarCanvas = document.getElementById("radar-canvas");
const distanceValue = document.getElementById("distance-value");
const removeButton = document.getElementById("remove-obstacle-button");
const alertInput = document.getElementById("alert-input");
const applyAlertButton =document.getElementById("apply-alert-button");
const settingsMessage = document.getElementById("settings-message");
const minAngleInput = document.getElementById("min-angle-input");
const maxAngleInput = document.getElementById("max-angle-input");
const connectionStatus = document.getElementById("connection-status");
const commandStatus = document.getElementById("command-status");
const ctx = radarCanvas.getContext("2d");
const mode = document.getElementById("mode-label");
let settingsInitialized = false;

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


function drawRadar(state, visibleSample){
    ctx.clearRect(0, 0, radarCanvas.width, radarCanvas.height);
    ctx.strokeStyle = "#495057";
    ctx.lineWidth = 1;
    drawRangeRing(50);
    drawRangeRing(100);
    drawRangeRing(150);
    const radians = state.angle * Math.PI / 180;
    const endX = 300 + 260 * Math.cos(radians);
    const endY = 300 - 260 * Math.sin(radians);

    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(300, 300);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    if (visibleSample !== null) {
        drawObstacle(
            visibleSample.angle,
            visibleSample.distanceCm,
            state.settings.alertCm
        );
    }
}



pollState();

function drawObstacle(angle, distanceCm, alertLimitCm) {
    // Konumu hesapla, ardından noktayı çiz.
    const radians = angle * Math.PI / 180;
    const radius = distanceCm / 150 * 260;
    const x = 300 + radius * Math.cos(radians);
    const y = 300 - radius * Math.sin(radians);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, 2 * Math.PI);
    //ctx.fillStyle = "#f59e0b";
    if(distanceCm <= alertLimitCm)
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
        angleValue.textContent = state.angle;

        const visibleSample = getVisibleSample(state);

        if (visibleSample === null) {
            distanceValue.textContent = "—";
        } else {
            distanceValue.textContent =
                visibleSample.distanceCm.toFixed(1) + " cm";
        }
        
        drawRadar(state, visibleSample);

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