const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { error } = require("node:console");

const state = {
    running: false,
    angle: 30,
    settings: {
        minAngle: 30,
        maxAngle: 150,
        alertCm: 50
    },
    samples: []
};
let direction = 1;
let measurementSeq = 0;
const obstacles = [
    { angle: 60, distanceCm: 40},
    { angle: 115, distanceCm: 95}
];
const webRoot = path.join(__dirname, "../web");

const staticFiles = {
    "/": ["index.html", "text/html"],
    "/index.html": ["index.html", "text/html"],
    "/app.js": ["app.js", "text/javascript"],
    "/simulation.js": ["simulation.js", "text/javascript"],
    "/transport.js": ["transport.js", "text/javascript"],
    "/vendor/bootstrap.min.css": ["vendor/bootstrap.min.css", "text/css"]
};

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8"
    });
    response.end(JSON.stringify(data));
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


function measureCurrentAngle()
{
    let distanceCm =null;
    obstacles.forEach(function(obstacle)
    {
        if (obstacle.angle === state.angle) {
            distanceCm = obstacle.distanceCm;
        }
    });

    measurementSeq +=1;

    const sample ={
        angle: state.angle,
        distanceCm:  distanceCm,
        seq: measurementSeq
    }   

    const index = state.samples.findIndex(function(existingSample){
        return existingSample.angle === state.angle;
});

    if(index === -1)
    {
        state.samples.push(sample);
    }
    else
    {
        state.samples[index] = sample;
    }
}




function advanceScan()
{
    if(!state.running)
    {
        return;
    }
    state.angle += 5 * direction;

    if (state.angle >= state.settings.maxAngle) 
    {
        state.angle = state.settings.maxAngle;
        direction= -1;
    }
    else if (state.angle <= state.settings.minAngle)
    {
        state.angle = state.settings.minAngle;
        direction =  1;
    }
    measureCurrentAngle();
}

setInterval(advanceScan, 300);




const server = http.createServer(function (request, response) {
    const pathname = new URL(request.url, "http://localhost").pathname;

    // Güncel cihaz durumunu gönder.
    if (request.method === "GET" && pathname === "/api/state") {
        sendJson(response, 200, state);
        return;
    }

    // Başlat ve durdur komutlarını işle.
    if (request.method === "POST" && (pathname === "/api/scan" || pathname === "/api/settings")) {
        let body = "";

        request.setEncoding("utf8");

        request.on("data", function (chunk) {
            body += chunk;
        });

        request.on("end", function () {
            let command;

            try {
                command = JSON.parse(body);
            } catch (error) {
                sendJson(response, 400, { error: "Geçersiz JSON" });
                return;
            }

            if(pathname === "/api/scan")
            {
                if(command ===null || typeof command.running !== "boolean")
                {
                    sendJson(response,400,{error: "running değeri true veya false olmali"});
                    return;
                }
                const wasRunning = state.running;
                state.running = command.running;
                
                if(state.running && !wasRunning)
                {
                    measureCurrentAngle();
                }
                sendJson(response, 200, state);
                return;
            }

            const errorMessage = validateSettings(command);

            if(errorMessage !== null)
            {
                sendJson(response, 400, { error: errorMessage });
                 return;
            }

            state.settings =
            {
                minAngle: command.minAngle,
                maxAngle: command.maxAngle,
                alertCm: command.alertCm
            }
            state.angle = state.settings.minAngle;
            direction = 1;
            state.samples =[];
            if (state.running) {
                measureCurrentAngle();
            }
            
            sendJson(response, 200, state);

        });

        return;
    }

    // Yalnızca listede tanımladığımız web dosyalarını gönder.
    const file = Object.hasOwn(staticFiles, pathname) ? staticFiles[pathname] : null;

    if (request.method === "GET" && file) {
        const filePath = path.join(webRoot, file[0]);

        fs.readFile(filePath, function (error, content) {
            if (error) {
                response.writeHead(500);
                response.end("Dosya okunamadi");
                return;
            }

            response.writeHead(200, {
                "Content-Type": file[1] + "; charset=utf-8"
            });
            response.end(content);
        });

        return;
    }

    response.writeHead(404);
    response.end("Adres bulunamadi");
});

server.listen(3000, "127.0.0.1", function () {
    console.log("Test sunucusu: http://127.0.0.1:3000");
});
