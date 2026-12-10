const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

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
const server = http.createServer(function (request, response) {
    const pathname = new URL(request.url, "http://localhost").pathname;

    // Güncel cihaz durumunu gönder.
    if (request.method === "GET" && pathname === "/api/state") {
        sendJson(response, 200, state);
        return;
    }

    // Başlat ve durdur komutlarını işle.
    if (request.method === "POST" && pathname === "/api/scan") {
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

            if (command === null || typeof command.running !== "boolean") {
                sendJson(response, 400, {
                    error: "running değeri true veya false olmalı"
                });
                return;
            }

            state.running = command.running;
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
