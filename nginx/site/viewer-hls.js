// viewer-hls.js - HLS Player s DVR funkcí
// Přehrává HLS stream z grid-controlleru

let player = null;
let ws = null;
let isLoggedIn = false;
const HLS_URL = 'http://localhost:8081/hls/master.m3u8';
const SIGNALING_URL = 'ws://localhost:3000';

// DOM elementy
const loginContainer = document.getElementById('loginContainer');
const viewerContainer = document.getElementById('viewerContainer');
const viewerNameInput = document.getElementById('viewerName');
const viewerCodeInput = document.getElementById('viewerCode');
const joinBtn = document.getElementById('joinBtn');
const loginError = document.getElementById('loginError');
const viewerStatus = document.getElementById('viewerStatus');
const streamStatusBadge = document.getElementById('streamStatusBadge');
const presenterListEl = document.getElementById('presenterList');
const qualitySelect = document.getElementById('qualitySelect');
const qualityInfo = document.getElementById('qualityInfo');

// Control buttons
const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const btnLive = document.getElementById('btnLive');
const btnBack30 = document.getElementById('btnBack30');
const btnBack5min = document.getElementById('btnBack5min');

console.log('🎥 MDS HLS Viewer inicializován');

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

    console.log('✅ Login úspěšný');
    isLoggedIn = true;

    // Skrýt login, zobrazit viewer
    loginContainer.style.display = 'none';
    viewerContainer.style.display = 'block';

    // Inicializovat Video.js player
    initPlayer();

    // Připojit k signaling serveru (pro seznam presenterů)
    connectSignaling();

    // Automaticky spustit přehrávání
    setTimeout(() => {
        if (player) {
            player.play().catch(err => {
                console.warn('Autoplay blokován:', err);
                qualityInfo.textContent = 'Klikni na ▶️ pro spuštění';
            });
        }
    }, 1000);
});

// === INICIALIZACE VIDEO.JS PLAYER ===
function initPlayer() {
    console.log('🎬 Inicializuji Video.js player');

    player = videojs('hlsPlayer', {
        controls: true,
        autoplay: false,
        preload: 'auto',
        fluid: true,
        liveui: true,
        html5: {
            vhs: {
                enableLowInitialPlaylist: true,
                smoothQualityChange: true,
                overrideNative: true
            },
            nativeAudioTracks: false,
            nativeVideoTracks: false
        }
    });

    // Nastavit HLS source
    player.src({
        src: HLS_URL,
        type: 'application/x-mpegURL'
    });

    // Event listeners
    player.on('loadedmetadata', () => {
        console.log('✅ HLS metadata načtena');
        updateQualityOptions();
        streamStatusBadge.textContent = '🟢 LIVE';
        streamStatusBadge.style.background = '#28a745';
    });

    player.on('playing', () => {
        console.log('▶️ Přehrávání běží');
        qualityInfo.textContent = 'Stream běží...';
    });

    player.on('pause', () => {
        console.log('⏸️ Přehrávání pozastaveno');
    });

    player.on('error', (error) => {
        console.error('❌ Player error:', player.error());
        streamStatusBadge.textContent = '🔴 Chyba';
        streamStatusBadge.style.background = '#dc3545';
        qualityInfo.textContent = 'Chyba při načítání streamu';
    });

    console.log('✅ Video.js player připraven');
}

// === KVALITA VIDEA ===
function updateQualityOptions() {
    if (!player || !player.qualityLevels) return;

    const levels = player.qualityLevels();
    qualitySelect.innerHTML = '<option value="auto">Auto (adaptivní)</option>';

    for (let i = 0; i < levels.length; i++) {
        const level = levels[i];
        const option = document.createElement('option');
        option.value = i;
        option.textContent = `${level.height}p (${Math.round(level.bitrate / 1000)}kbps)`;
        qualitySelect.appendChild(option);
    }

    // Event listener pro změnu kvality
    levels.on('change', function() {
        for (let i = 0; i < levels.length; i++) {
            if (levels[i].enabled) {
                qualityInfo.textContent = `Kvalita: ${levels[i].height}p`;
                break;
            }
        }
    });

    console.log(`📊 Nalezeno ${levels.length} kvalit`);
}

qualitySelect?.addEventListener('change', function() {
    if (!player || !player.qualityLevels) return;

    const levels = player.qualityLevels();
    const selectedIndex = this.value;

    if (selectedIndex === 'auto') {
        // Auto - povolit všechny
        for (let i = 0; i < levels.length; i++) {
            levels[i].enabled = true;
        }
        qualityInfo.textContent = 'Kvalita: Auto';
    } else {
        // Manuální výběr - povolit pouze vybranou
        for (let i = 0; i < levels.length; i++) {
            levels[i].enabled = (i == selectedIndex);
        }
    }
});

// === OVLÁDACÍ TLAČÍTKA ===
playBtn?.addEventListener('click', () => {
    if (player) {
        player.play();
    }
});

pauseBtn?.addEventListener('click', () => {
    if (player) {
        player.pause();
    }
});

// === DVR FUNKCE ===
btnLive?.addEventListener('click', () => {
    if (player && player.liveTracker) {
        player.liveTracker.seekToLiveEdge();
        console.log('⏭️ Přechod na LIVE');
        qualityInfo.textContent = 'Přechod na LIVE...';
    }
});

btnBack30?.addEventListener('click', () => {
    if (player) {
        const currentTime = player.currentTime();
        player.currentTime(Math.max(0, currentTime - 30));
        console.log('⏪ -30 sekund');
        qualityInfo.textContent = 'Posunuto -30s';
    }
});

btnBack5min?.addEventListener('click', () => {
    if (player) {
        const currentTime = player.currentTime();
        player.currentTime(Math.max(0, currentTime - 300));
        console.log('⏪ -5 minut');
        qualityInfo.textContent = 'Posunuto -5 minut';
    }
});

// === SIGNALING (pro seznam presenterů) ===
function connectSignaling() {
    ws = new WebSocket(SIGNALING_URL);

    ws.onopen = () => {
        console.log('🔗 Připojeno k signaling serveru');

        ws.send(JSON.stringify({
            type: 'join',
            role: 'viewer'
        }));

        viewerStatus.textContent = '🟢 Připojeno';
        viewerStatus.className = 'status-badge status-online';
    };

    ws.onmessage = (event) => {
        try {
            const msg = JSON.parse(event.data);

            if (msg.type === 'presenter-list') {
                updatePresenterList(msg.presenters);
            }
        } catch (e) {
            console.error('❌ Chyba při parsování WS zprávy');
        }
    };

    ws.onclose = () => {
        console.log('❌ Odpojeno od signaling serveru');
        viewerStatus.textContent = '🔴 Odpojeno';
        viewerStatus.className = 'status-badge status-offline';
    };

    ws.onerror = (error) => {
        console.error('❌ WS error:', error);
    };
}

function updatePresenterList(presenters) {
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

    console.log(`👥 Aktualizován seznam presenterů: ${presenters.length}`);
}

// === CLEANUP ===
window.addEventListener('beforeunload', () => {
    if (player) {
        player.dispose();
    }
    if (ws) {
        ws.close();
    }
});
