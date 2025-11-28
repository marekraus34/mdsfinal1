// WebRTC signaling server – až 6 presenterů + více viewerů
// Používá WebSocket (npm install ws)

const WebSocket = require("ws");

const PORT = 3000;
const wss = new WebSocket.Server({ port: PORT });

console.log(`WebRTC signaling server běží na ws://localhost:${PORT}`);

// Mapa presenterů: { camId: { ws, name } }
const presenters = new Map();
const MAX_PRESENTERS = 6;

// Pole viewerů
const viewers = new Set();

// Bezpečné odeslání zprávy přes WS
function safeSend(sock, msg) {
    if (!sock || sock.readyState !== WebSocket.OPEN) return;
    sock.send(JSON.stringify(msg));
}

// Broadcastovat seznam aktivních presenterů všem viewerům
function broadcastPresenterList() {
    const presenterList = Array.from(presenters.entries()).map(([camId, data]) => ({
        camId,
        name: data.name
    }));

    viewers.forEach(viewer => {
        safeSend(viewer, {
            type: "presenter-list",
            presenters: presenterList
        });
    });
}

// Najít první volné camId (cam1-cam6)
function getNextAvailableCamId() {
    for (let i = 1; i <= MAX_PRESENTERS; i++) {
        const camId = `cam${i}`;
        if (!presenters.has(camId)) {
            return camId;
        }
    }
    return null;
}

wss.on("connection", (ws) => {
    console.log("Nové WebSocket připojení");

    ws.on("message", (raw) => {
        let msg;
        try {
            msg = JSON.parse(raw);
        } catch (e) {
            console.error("Nevalidní JSON:", raw);
            return;
        }

        switch (msg.type) {

            // ----------------------------
            // JOIN
            // ----------------------------
            case "join":
                if (msg.role === "presenter") {
                    // Najít volné camId
                    const camId = getNextAvailableCamId();

                    if (!camId) {
                        safeSend(ws, {
                            type: "error",
                            message: "Maximum počet presenterů (6) byl dosažen"
                        });
                        ws.close();
                        return;
                    }

                    // Uložit presentera
                    presenters.set(camId, {
                        ws: ws,
                        name: msg.name || camId
                    });

                    ws.camId = camId; // Uložit camId do ws objektu pro pozdější použití
                    ws.role = "presenter";

                    console.log(`✅ Presenter připojen jako ${camId} (${msg.name})`);
                    console.log(`   Aktivní presenters: ${presenters.size}/${MAX_PRESENTERS}`);

                    safeSend(ws, {
                        type: "joined",
                        role: "presenter",
                        camId: camId
                    });

                    // Oznámit všem viewerům aktualizovaný seznam
                    broadcastPresenterList();
                }

                if (msg.role === "viewer") {
                    viewers.add(ws);
                    ws.role = "viewer";

                    console.log(`👁️ Viewer připojen (celkem ${viewers.size} viewerů)`);

                    safeSend(ws, {
                        type: "joined",
                        role: "viewer"
                    });

                    // Poslat aktuální seznam presenterů
                    const presenterList = Array.from(presenters.entries()).map(([camId, data]) => ({
                        camId,
                        name: data.name
                    }));

                    safeSend(ws, {
                        type: "presenter-list",
                        presenters: presenterList
                    });
                }
                break;

            // ----------------------------
            // OFFER (Presenter → Viewer nebo Viewer → Presenter)
            // ----------------------------
            case "offer":
                if (msg.from && msg.to) {
                    console.log(`📤 OFFER: ${msg.from} → ${msg.to}`);

                    // Najít cílový socket
                    if (msg.to.startsWith('cam')) {
                        // Offer směřuje k presenterovi
                        const targetPresenter = presenters.get(msg.to);
                        if (targetPresenter) {
                            safeSend(targetPresenter.ws, {
                                type: "offer",
                                sdp: msg.sdp,
                                from: msg.from
                            });
                        }
                    } else {
                        // Offer směřuje k viewerovi - broadcast všem
                        viewers.forEach(viewer => {
                            safeSend(viewer, {
                                type: "offer",
                                sdp: msg.sdp,
                                from: msg.from
                            });
                        });
                    }
                }
                break;

            // ----------------------------
            // ANSWER (Viewer → Presenter nebo Presenter → Viewer)
            // ----------------------------
            case "answer":
                if (msg.from && msg.to) {
                    console.log(`📥 ANSWER: ${msg.from} → ${msg.to}`);

                    if (msg.to.startsWith('cam')) {
                        // Answer směřuje k presenterovi
                        const targetPresenter = presenters.get(msg.to);
                        if (targetPresenter) {
                            safeSend(targetPresenter.ws, {
                                type: "answer",
                                sdp: msg.sdp,
                                from: msg.from
                            });
                        }
                    } else {
                        // Answer směřuje k viewerovi
                        viewers.forEach(viewer => {
                            safeSend(viewer, {
                                type: "answer",
                                sdp: msg.sdp,
                                from: msg.from
                            });
                        });
                    }
                }
                break;

            // ----------------------------
            // ICE kandidáty
            // ----------------------------
            case "ice":
                if (msg.from && msg.to) {
                    if (msg.to.startsWith('cam')) {
                        // ICE kandidát pro presentera
                        const targetPresenter = presenters.get(msg.to);
                        if (targetPresenter) {
                            safeSend(targetPresenter.ws, {
                                type: "ice",
                                candidate: msg.candidate,
                                from: msg.from
                            });
                        }
                    } else {
                        // ICE kandidát pro viewery
                        viewers.forEach(viewer => {
                            safeSend(viewer, {
                                type: "ice",
                                candidate: msg.candidate,
                                from: msg.from
                            });
                        });
                    }
                }
                break;

            default:
                console.log("Neznámá zpráva:", msg.type);
        }
    });

    ws.on("close", () => {
        console.log("WebSocket se odpojil");

        // Presenter se odpojil
        if (ws.role === "presenter" && ws.camId) {
            console.log(`❌ Presenter ${ws.camId} odpojen`);
            presenters.delete(ws.camId);
            console.log(`   Zbývající presenters: ${presenters.size}/${MAX_PRESENTERS}`);

            // Aktualizovat seznam pro všechny viewery
            broadcastPresenterList();
        }

        // Viewer se odpojil
        if (ws.role === "viewer") {
            viewers.delete(ws);
            console.log(`👁️ Viewer odpojen (zbývá ${viewers.size} viewerů)`);
        }
    });
});
