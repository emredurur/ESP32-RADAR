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
        if(isSimulation)
            {
                return setScanRunning(running);
            }

            const response = await fetch("/api/scan",{
                method : "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    running: running
                }),
                signal: AbortSignal.timeout(3000)

            });

            if(!response.ok)
            {
                throw new Error("Tarama komutu başarısız: HTTP " + response.status);                
            }
            return await response.json();
    },

    applySettings: async function (settings) {

            if(isSimulation)
            {
                return applySettings(settings);
            }

            const response = await fetch("/api/settings",{
                method: "POST",
                headers: {
                    "Content-Type":"application/json"
                },
                body: JSON.stringify(settings),
                signal: AbortSignal.timeout(3000)
            });

            if(response.status === 400)
            {
                return await response.json();
            }

            if(!response.ok)
            {
                throw new Error("Ayar komutu başarısız: HTTP " + response.status);   
            }

            return await response.json();

    }
};

if (isSimulation) {
    setInterval(advanceScan, 300);
}