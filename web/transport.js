const transport = {
    getState: async function () {
        return getState();
    },

    setScanRunning: async function (running) {
        return setScanRunning(running);
    },

    applySettings: async function (settings) {
        return applySettings(settings);
    }
};