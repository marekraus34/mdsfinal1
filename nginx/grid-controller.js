// grid-controller.js
// Spouštěj z adresáře MDS/nginx: node grid-controller.js
// Dynamická mřížka 1–6 kamer s popisky -> RTMP final/257148

const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const RTMP_APP_IN = 'live';      // vstupní RTMP app (cam1..cam6)
const RTMP_APP_OUT = 'final';    // výstupní RTMP app (257148)
const RTMP_PORT = 1936;
const HTTP_STATS_URL = 'http://localhost:8081/stats';
const MAX_CAMERAS = 6;
const FFMPEG_PATH = 'ffmpeg';

// TADY SI PŘEPIŠ JMÉNA PODLE SEBE
const NAME_BY_CAM = {
    cam1: 'Martin',
    cam2: 'Mára',
    cam3: 'Libuška',
    cam4: 'Přednášející 4',
    cam5: 'Přednášející 5',
    cam6: 'Přednášející 6'
};

let currentActive = [];
let ffmpegProc = null;
let updateCount = 0;

const POLL_INTERVAL_MS = 5000; // každých 5 s se podíváme na /stats

console.log('╔═══════════════════════════════════════════════════════════╗');
console.log('║      MDS GRID CONTROLLER - Multi-Camera Composer          ║');
console.log('╚═══════════════════════════════════════════════════════════╝');
console.log('');
console.log('📡 Konfigurace:');
console.log('   • Vstup:    rtmp://localhost:' + RTMP_PORT + '/' + RTMP_APP_IN + '/cam[1-6]');
console.log('   • Výstup:   rtmp://localhost:' + RTMP_PORT + '/' + RTMP_APP_OUT + '/257148');
console.log('   • HLS URL:  http://localhost:8081/hls/index.m3u8');
console.log('   • Polling:  každých ' + (POLL_INTERVAL_MS / 1000) + 's');
console.log('   • Max kamer: ' + MAX_CAMERAS);
console.log('');
console.log('👥 Názvy presenterů:');
for (const [cam, name] of Object.entries(NAME_BY_CAM)) {
    console.log('   • ' + cam + ': ' + name);
}
console.log('');
console.log('🔄 Spouštím grid controller...');
console.log('');

// ----------- čtení /stats -------------

function fetchActiveCams(callback) {
    http.get(HTTP_STATS_URL, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
            const cams = parseCamsFromStats(data);
            callback(null, cams);
        });
    }).on('error', (err) => {
        console.error('❌ Chyba při čtení /stats:', err.message);
        callback(err, []);
    });
}

function parseCamsFromStats(xmlString) {
    const result = new Set();
    const streamRegex = /<stream>[\s\S]*?<name>([^<]+)<\/name>[\s\S]*?<\/stream>/g;
    let m;
    while ((m = streamRegex.exec(xmlString)) !== null) {
        const name = m[1].trim();
        if (/^cam[1-6]$/.test(name)) {
            result.add(name);
        }
    }
    return Array.from(result).sort();
}

function arraysEqual(a, b) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

// ---------- pomocná funkce pro text v drawtext ----------

function getLabelForCam(camName) {
    const label = NAME_BY_CAM[camName] || camName;
    return label.replace(/[:'\\]/g, '').replace(/,/g, ' ');
}

// ----------- FFmpeg argy -------------

function buildFfmpegArgs(activeCams) {
    const n = activeCams.length;
    if (n === 0) return null;

    const args = [];

    // vstupy: camX z application "live"
    for (const cam of activeCams) {
        args.push('-i', `rtmp://localhost:${RTMP_PORT}/${RTMP_APP_IN}/${cam}`);
    }

    const filterParts = [];

    // pro každý vstup: scale+pad na 640x360 + drawtext se jménem mluvčího
    for (let i = 0; i < n; i++) {
        const camName = activeCams[i];
        const label = getLabelForCam(camName);

        filterParts.push(
            `[${i}]` +
            `scale=640:360:force_original_aspect_ratio=decrease,` +
            `pad=640:360:(ow-iw)/2:(oh-ih)/2,` +
            `drawtext=fontfile='C\\:/Windows/Fonts/arial.ttf':` +
            `text='${label}':` +
            `x=10:y=h-30:` +
            `fontsize=24:fontcolor=white:` +
            `box=1:boxcolor=0x00000099[v${i}]`
        );
    }

    if (n === 1) {
        // 1 kamera -> fullscreen grid (1280x720)
        filterParts.push('[v0]scale=1280:720[vgrid_temp]');
    } else {
        // 2–6 kamer -> mřížka max 3x2 dlaždice (1920x720)
        const tiles = [];
        for (let i = 0; i < n; i++) {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const x = col * 640;
            const y = row * 360;
            tiles.push(`${x}_${y}`);
        }
        const layoutStr = tiles.join('|');
        const vInputs = Array.from({ length: n }, (_, i) => `[v${i}]`).join('');
        filterParts.push(`${vInputs}xstack=inputs=${n}:layout=${layoutStr}[vgrid_temp]`);
    }

    // Split video na 3 výstupy pro 3 HLS varianty
    filterParts.push('[vgrid_temp]split=3[vout0][vout1][vout2]');

    // audio – mix všech kamer do jedné stopy
    if (n === 1) {
        // audio přímo z prvního vstupu (0:a) - split na 3 výstupy
        filterParts.push('[0:a]asplit=3[aout0][aout1][aout2]');
    } else {
        const aInputs = Array.from({ length: n }, (_, i) => `[${i}:a]`).join('');
        filterParts.push(`${aInputs}amix=inputs=${n}:normalize=1[amix_temp]`);
        filterParts.push('[amix_temp]asplit=3[aout0][aout1][aout2]');
    }

    const filterComplex = filterParts.join(';');
    args.push('-filter_complex', filterComplex);

    // HLS výstup s 3 variantami (720p, 480p, 360p) + DVR
    // Map split video a audio pro každou variantu
    args.push(
        // Varianta 1: 720p @ 2.8 Mbps
        '-map', '[vout0]',
        '-map', '[aout0]',
        '-c:v:0', 'libx264',
        '-preset', 'veryfast',
        '-pix_fmt', 'yuv420p',
        '-s:v:0', '1280x720',
        '-b:v:0', '2800k',
        '-maxrate:v:0', '2996k',
        '-bufsize:v:0', '4200k',
        '-g:v:0', '60',
        '-keyint_min:v:0', '60',
        '-sc_threshold:v:0', '0',
        '-profile:v:0', 'main',
        '-level:v:0', '4.0',

        // Varianta 2: 480p @ 1.6 Mbps
        '-map', '[vout1]',
        '-map', '[aout1]',
        '-c:v:1', 'libx264',
        '-preset', 'veryfast',
        '-pix_fmt', 'yuv420p',
        '-s:v:1', '854x480',
        '-b:v:1', '1600k',
        '-maxrate:v:1', '1712k',
        '-bufsize:v:1', '2400k',
        '-g:v:1', '60',
        '-keyint_min:v:1', '60',
        '-sc_threshold:v:1', '0',
        '-profile:v:1', 'main',
        '-level:v:1', '3.1',

        // Varianta 3: 360p @ 800 kbps
        '-map', '[vout2]',
        '-map', '[aout2]',
        '-c:v:2', 'libx264',
        '-preset', 'veryfast',
        '-pix_fmt', 'yuv420p',
        '-s:v:2', '640x360',
        '-b:v:2', '800k',
        '-maxrate:v:2', '856k',
        '-bufsize:v:2', '1200k',
        '-g:v:2', '60',
        '-keyint_min:v:2', '60',
        '-sc_threshold:v:2', '0',
        '-profile:v:2', 'baseline',
        '-level:v:2', '3.0',

        // Audio pro všechny varianty
        '-c:a', 'aac',
        '-ar', '48000',
        '-ac', '2',
        '-b:a:0', '128k',
        '-b:a:1', '128k',
        '-b:a:2', '96k',

        // HLS parametry s DVR
        '-f', 'hls',
        '-hls_time', '4',                    // Délka každého segmentu: 4s
        '-hls_list_size', '300',             // DVR buffer: 300 segmentů = 20 min (300 * 4s = 1200s)
        '-hls_flags', 'delete_segments',     // Mazat staré segmenty
        '-hls_segment_type', 'mpegts',
        '-hls_segment_filename', path.join('temp', 'tmp_hls', 'stream_%v_%03d.ts'),
        '-master_pl_name', 'master.m3u8',
        '-var_stream_map', 'v:0,a:0 v:1,a:1 v:2,a:2',
        path.join('temp', 'tmp_hls', 'stream_%v.m3u8')
    );

    return args;
}

function getGridLayout(count) {
    if (count === 1) return '1x1 (fullscreen)';
    if (count === 2) return '2x1';
    if (count <= 3) return '3x1';
    if (count <= 6) return '3x2';
    return 'custom';
}

function startFfmpeg(activeCams) {
    const args = buildFfmpegArgs(activeCams);
    if (!args) {
        console.log('⚪ Žádné aktivní kamery → FFmpeg neběží');
        return;
    }

    const layout = getGridLayout(activeCams.length);
    const names = activeCams.map(cam => NAME_BY_CAM[cam] || cam).join(', ');
    
    console.log('');
    console.log('▶️  SPOUŠTÍM FFMPEG GRID:');
    console.log('   📹 Kamery:  ' + activeCams.join(', '));
    console.log('   👥 Jména:   ' + names);
    console.log('   📐 Layout:  ' + layout);
    console.log('   🎬 Výstup:  HLS s 3 variantami (720p, 480p, 360p)');
    console.log('   📂 Soubory: temp/tmp_hls/master.m3u8');
    console.log('   ⏱️  DVR:     20 minut (300 segmentů × 4s)');
    console.log('');
    console.log('🔧 FFmpeg příkaz:', FFMPEG_PATH, args.join(' '));
    console.log('');

    ffmpegProc = spawn(FFMPEG_PATH, args, {
        cwd: process.cwd(),
        stdio: ['ignore', 'pipe', 'pipe']
    });

    // Logovat FFmpeg výstupy
    ffmpegProc.stderr.on('data', (data) => {
        const output = data.toString();
        // Logovat chyby, vstupy a výstupy
        if (output.includes('Error') || output.includes('failed') || output.includes('Invalid') ||
            output.includes('Input #') || output.includes('Output #') || output.includes('Stream #')) {
            console.log('📹 FFmpeg:', output.trim());
        }
    });

    ffmpegProc.on('exit', (code, signal) => {
        if (code !== 0 && code !== null) {
            console.log('⏹️  FFmpeg ukončen (code=' + code + ', signal=' + signal + ')');
        }
        ffmpegProc = null;
    });
}

function stopFfmpeg() {
    if (ffmpegProc) {
        console.log('⏹️  Zastavuji FFmpeg grid...');
        ffmpegProc.kill('SIGTERM');
        ffmpegProc = null;
    }
}

function updatePipeline(newActive) {
    if (!newActive) newActive = [];
    
    updateCount++;
    
    if (!arraysEqual(currentActive, newActive)) {
        console.log('');
        console.log('🔄 UPDATE #' + updateCount + ' - Změna aktivních kamer:');
        console.log('   Předchozí: [' + (currentActive.length > 0 ? currentActive.join(', ') : 'žádné') + ']');
        console.log('   Nové:      [' + (newActive.length > 0 ? newActive.join(', ') : 'žádné') + ']');
        
        currentActive = newActive.slice();

        stopFfmpeg();

        if (currentActive.length > 0) {
            startFfmpeg(currentActive);
        } else {
            console.log('⚪ Žádné kamery aktivní → grid vypnut');
        }
    } else {
        // Tiché logování bez změny
        process.stdout.write('.');
    }
}

// ----------- hlavní loop -------------

function poll() {
    fetchActiveCams((err, cams) => {
        if (err) {
            console.error('❌ Nepodařilo se načíst aktivní kamery');
        } else {
            const limited = cams.filter((c, idx) => idx < MAX_CAMERAS);
            updatePipeline(limited);
        }
    });
}

// První poll ihned
poll();

// Pak každých X sekund
setInterval(poll, POLL_INTERVAL_MS);

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('');
    console.log('');
    console.log('🛑 Zastavuji grid controller...');
    stopFfmpeg();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('');
    console.log('🛑 Zastavuji grid controller...');
    stopFfmpeg();
    process.exit(0);
});
