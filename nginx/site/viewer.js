// viewer.js - GRID VIEW
// Zobrazuje WebRTC streamy od všech presenterů v gridu (max 6)

// === Globální proměnné ===
let ws = null;
let isLoggedIn = false;
let myViewerId = `viewer_${Math.random().toString(36).substr(2, 9)}`;

// Mapa peer connections: { camId: RTCPeerConnection }
const peerConnections = new Map();

// Mapa video elementů: { camId: HTMLVideoElement }
const videoElements = new Map();

// Seznam aktivních presenterů
let activePresenters = [];

const SIGNALING_URL = 'ws://localhost:3000';

// DOM elementy
const loginContainer = document.getElementById('loginContainer');
const viewerContainer = document.getElementById('viewerContainer');
const viewerNameInput = document.getElementById('viewerName');
const viewerCodeInput = document.getElementById('viewerCode');
const joinBtn = document.getElementById('joinBtn');
const loginError = document.getElementById('loginError');
const viewerStatus = document.getElementById('viewerStatus');
const presenterListEl = document.getElementById('presenterList');
const videoContainer = document.querySelector('.video-container');

console.log('🎥 MDS Viewer inicializován');

// === LOGIN ===
joinBtn?.addEventListener('click', async function() {
    const name = viewerNameInput.value.trim();
    const code = viewerCodeInput.value.trim();

    if (!name) {
        loginError.textContent = '❌ Zadej jméno';
        return;
    }

    if (!code) {
        loginError.textContent = '❌ Zadej kód místnosti';
        return;
    }

    if (code !== 'mds2025') {
        loginError.textContent = '❌ Nesprávný kód';
        return;
    }

    console.log('✅ Login úspěšný, připojuji se...');

    isLoggedIn = true;

    // Skrýt login, zobrazit viewer UI
    loginContainer.style.display = 'none';
    viewerContainer.style.display = 'block';

    // Připojit k signaling serveru
    connectSignaling();
});

// === WEBRTC SIGNALING ===
function connectSignaling() {
    ws = new WebSocket(SIGNALING_URL);

    ws.onopen = () => {
        console.log('🔗 WS: připojeno k signaling serveru');

        // Zaregistrovat se jako viewer
        ws.send(JSON.stringify({
            type: 'join',
            role: 'viewer',
            viewerId: myViewerId
        }));

        updateStatus('🟢 Připojeno', true);
    };

    ws.onmessage = async (event) => {
        let msg;
        try {
            msg = JSON.parse(event.data);
        } catch (e) {
            console.error('❌ Nevalidní WS zpráva:', event.data);
            return;
        }

        console.log('📨 WS zpráva:', msg.type, msg);

        switch (msg.type) {
            case 'joined':
                console.log(`✅ Připojen jako ${msg.role}`);
                break;

            case 'presenter-list':
                console.log('📋 Seznam presenterů:', msg.presenters);
                updatePresenterList(msg.presenters);

                // Vytvořit peer connections pro všechny nové presentery
                for (const presenter of msg.presenters) {
                    if (!peerConnections.has(presenter.camId)) {
                        await createPeerConnection(presenter.camId, presenter.name);
                    }
                }

                // Odstranit peer connections pro odpojené presentery
                for (const camId of peerConnections.keys()) {
                    const stillActive = msg.presenters.some(p => p.camId === camId);
                    if (!stillActive) {
                        removePeerConnection(camId);
                    }
                }
                break;

            case 'offer':
                // Presenter poslal offer
                if (msg.from && msg.sdp) {
                    console.log(`📥 Přijat offer od ${msg.from}`);
                    await handleOffer(msg.from, msg.sdp);
                }
                break;

            case 'ice':
                // ICE kandidát od presentera
                if (msg.from && msg.candidate) {
                    await handleIceCandidate(msg.from, msg.candidate);
                }
                break;

            default:
                console.log('❓ Neznámý typ zprávy:', msg.type);
        }
    };

    ws.onclose = () => {
        console.log('❌ WS: odpojeno od signaling serveru');
        updateStatus('🔴 Odpojeno', false);

        // Zavřít všechna peer spojení
        for (const [camId, pc] of peerConnections) {
            pc.close();
        }
        peerConnections.clear();
        videoElements.clear();
    };

    ws.onerror = (err) => {
        console.error('❌ WS chyba:', err);
        updateStatus('🔴 Chyba připojení', false);
    };
}

// === PRESENTER LIST UI ===
function updatePresenterList(presenters) {
    activePresenters = presenters;

    if (!presenterListEl) return;

    if (presenters.length === 0) {
        presenterListEl.innerHTML = '<div style="color: #999;">Žádní aktivní presenters</div>';
    } else {
        presenterListEl.innerHTML = presenters.map(p => `
            <div style="padding: 5px; background: #2d2d2d; margin-bottom: 5px; border-radius: 5px;">
                🎥 ${p.name} <span style="color: #667eea;">(${p.camId})</span>
            </div>
        `).join('');
    }
}

// === VYTVOŘENÍ PEER CONNECTION ===
async function createPeerConnection(camId, name) {
    if (peerConnections.has(camId)) {
        console.log(`⚠️ Peer connection pro ${camId} již existuje`);
        return;
    }

    console.log(`🔗 Vytvářím peer connection pro ${camId} (${name})`);

    const pc = new RTCPeerConnection({
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' }
        ]
    });

    // Uložit do mapy
    peerConnections.set(camId, pc);

    // Při příjmu remote streamu
    pc.ontrack = (event) => {
        console.log(`📺 Přijat track od ${camId}:`, event.track.kind);

        if (event.streams && event.streams[0]) {
            createOrUpdateVideoElement(camId, name, event.streams[0]);
        }
    };

    // ICE kandidáti
    pc.onicecandidate = (event) => {
        if (event.candidate && ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({
                type: 'ice',
                from: myViewerId,
                to: camId,
                candidate: event.candidate
            }));
        }
    };

    // Connection state
    pc.onconnectionstatechange = () => {
        console.log(`WebRTC ${camId}: ${pc.connectionState}`);

        const videoEl = videoElements.get(camId);
        if (videoEl) {
            const statusBadge = videoEl.closest('.video-cell')?.querySelector('.stream-status');
            if (statusBadge) {
                if (pc.connectionState === 'connected') {
                    statusBadge.textContent = '🟢 LIVE';
                    statusBadge.style.background = '#28a745';
                } else if (pc.connectionState === 'connecting') {
                    statusBadge.textContent = '🟡 Připojování...';
                    statusBadge.style.background = '#ffc107';
                } else if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
                    statusBadge.textContent = '🔴 Offline';
                    statusBadge.style.background = '#dc3545';
                }
            }
        }
    };

    return pc;
}

// === ODSTRANĚNÍ PEER CONNECTION ===
function removePeerConnection(camId) {
    console.log(`🗑️ Odstraňuji peer connection pro ${camId}`);

    const pc = peerConnections.get(camId);
    if (pc) {
        pc.close();
        peerConnections.delete(camId);
    }

    // Odstranit video element
    const videoEl = videoElements.get(camId);
    if (videoEl) {
        videoEl.closest('.video-cell')?.remove();
        videoElements.delete(camId);
    }
}

// === VYTVOŘENÍ/AKTUALIZACE VIDEO ELEMENTU ===
function createOrUpdateVideoElement(camId, name, stream) {
    let videoEl = videoElements.get(camId);

    if (!videoEl) {
        console.log(`🎬 Vytvářím video element pro ${camId}`);

        // Vytvořit nový video cell
        const videoCell = document.createElement('div');
        videoCell.className = 'video-cell';
        videoCell.innerHTML = `
            <div class="video-header">
                <span class="video-title">🎥 ${name} (${camId})</span>
                <span class="stream-status">🟡 Připojování...</span>
            </div>
            <div class="video-wrapper">
                <video autoplay playsinline></video>
            </div>
        `;

        videoEl = videoCell.querySelector('video');
        videoElements.set(camId, videoEl);

        // Přidat do gridu
        if (videoContainer) {
            videoContainer.appendChild(videoCell);
            updateGridLayout();
        }
    }

    // Nastavit stream
    videoEl.srcObject = stream;
}

// === AKTUALIZACE GRID LAYOUTU ===
function updateGridLayout() {
    if (!videoContainer) return;

    const count = videoElements.size;

    // Dynamický grid layout based na počtu videí
    if (count === 1) {
        videoContainer.style.gridTemplateColumns = '1fr';
    } else if (count === 2) {
        videoContainer.style.gridTemplateColumns = '1fr 1fr';
    } else if (count <= 4) {
        videoContainer.style.gridTemplateColumns = 'repeat(2, 1fr)';
    } else if (count <= 6) {
        videoContainer.style.gridTemplateColumns = 'repeat(3, 1fr)';
    }
}

// === ZPRACOVÁNÍ OFFER ===
async function handleOffer(camId, sdp) {
    let pc = peerConnections.get(camId);

    if (!pc) {
        // Vytvořit peer connection, pokud ještě neexistuje
        const presenter = activePresenters.find(p => p.camId === camId);
        pc = await createPeerConnection(camId, presenter?.name || camId);
    }

    try {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        console.log(`✅ Remote description nastaven pro ${camId}`);

        // Vytvořit answer
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        // Poslat answer zpět presenterovi
        ws.send(JSON.stringify({
            type: 'answer',
            from: myViewerId,
            to: camId,
            sdp: pc.localDescription
        }));

        console.log(`📤 Answer odeslán pro ${camId}`);

    } catch (error) {
        console.error(`❌ Chyba při zpracování offer od ${camId}:`, error);
    }
}

// === ZPRACOVÁNÍ ICE CANDIDATE ===
async function handleIceCandidate(camId, candidate) {
    const pc = peerConnections.get(camId);

    if (!pc) {
        console.warn(`⚠️ Peer connection pro ${camId} neexistuje`);
        return;
    }

    try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
        console.log(`✅ ICE kandidát přidán pro ${camId}`);
    } catch (error) {
        console.error(`❌ Chyba při přidání ICE kandidáta pro ${camId}:`, error);
    }
}

// === STATUS UPDATE ===
function updateStatus(text, isOnline) {
    if (viewerStatus) {
        viewerStatus.textContent = text;
        viewerStatus.className = 'status-badge ' + (isOnline ? 'status-online' : 'status-offline');
    }
}

// === CLEANUP ===
window.addEventListener('beforeunload', () => {
    // Zavřít všechna peer spojení
    for (const [camId, pc] of peerConnections) {
        pc.close();
    }

    // Zavřít WebSocket
    if (ws) {
        ws.close();
    }
});
