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

const server = http.createServer(function (request, response) {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (request.method === "GET" && pathname === "/api/state") {
        response.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8"
        });
        response.end(JSON.stringify(state));
        return;
    }
    
    const file = staticFiles[pathname];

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