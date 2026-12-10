const http = require("node:http");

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

const server = http.createServer(function (request, response) {
    if (request.method === "GET" && request.url === "/api/state") {
        response.writeHead(200, {
            "Content-Type": "application/json; charset=utf-8"
        });
        response.end(JSON.stringify(state));
        return;
    }

    response.writeHead(404);
    response.end("Adres bulunamadi");
});

server.listen(3000, "127.0.0.1", function () {
    console.log("Test sunucusu: http://127.0.0.1:3000");
});