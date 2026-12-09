const urlParams = new URLSearchParams(window.location.search);
const isSimulation = urlParams.get("mode") === "sim";

const transport = {
    getState: async function () {
        if(isSimulation)
        {
            return getState();
        }
        const response = await fetch("/api/state",{
            cache : "no-store",
            signal: AbortSignal.timeout(3000)
        });
        if(!response.ok)
        {
            throw new Error("Durum isteği başarısız: HTTP " + response.status);
        }
        return await response.json();
    },

    setScanRunning: async function (running) {
        if(!isSimulation)
            {
                throw new Error("Cihaz İletişimi Henüz Eklenmedi");
            }
        return setScanRunning(running);
    },

    applySettings: async function (settings) {
        if(!isSimulation)
            {
                throw new Error("Cihaz İletişimi Henüz Eklenmedi");
            }
        return applySettings(settings);
    }
};

if (isSimulation) {
    setInterval(advanceScan, 300);
}