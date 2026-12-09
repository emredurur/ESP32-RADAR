const urlParams = new URLSearchParams(window.location.search);
const isSimulation = urlParams.get("mode") === "sim";

const transport = {
    getState: async function () {
        if(!isSimulation)
        {
            throw new Error("Cihaz İletişimi Henüz Eklenmedi");
        }
        return getState();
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