// Upload Server - Přijímá media chunks z browseru a píše do FFmpeg → RTMP
const WebSocket = require('ws');
const { spawn } = require('child_process');

const PORT = 3001;
const NGINX_RTMP_URL = 'rtmp://localhost:1936/live';

// Mapa aktivních FFmpeg procesů: { camId: ffmpegProcess }
const activeFFmpegProcesses = new Map();

const wss = new WebSocket.Server({ port: PORT });

console.log('╔═══════════════════════════════════════════════════════════╗');
console.log('║        MDS Upload Server - Media Chunks to RTMP          ║');
console.log('╚═══════════════════════════════════════════════════════════╝');
console.log('');
console.log(`📡 Upload server běží na ws://localhost:${PORT}`);
console.log(`🎯 Target RTMP: ${NGINX_RTMP_URL}/[camId]`);
console.log('');

wss.on('connection', (ws) => {
    let camId = null;
    let presenterName = null;
    let ffmpeg = null;

    console.log('🔗 Nové WebSocket připojení');

    ws.on('message', (data) => {
        // První zpráva je JSON s metadaty
        if (!camId) {
            try {
                const metadata = JSON.parse(data);

                if (metadata.type === 'start') {
                    camId = metadata.camId;
                    presenterName = metadata.presenterName || camId;

                    console.log(`✅ Zahájení streamu: ${camId} (${presenterName})`);

                    // Spustit FFmpeg pro tento stream
                    ffmpeg = startFFmpeg(camId);
                    activeFFmpegProcesses.set(camId, ffmpeg);

                    ws.send(JSON.stringify({ type: 'ready', camId }));
                }
            } catch (e) {
                // Není JSON, pravděpodobně první chunk
                console.warn('⚠️ Přijata data před inicializací');
            }
        } else {
            // Binary data - media chunk
            if (ffmpeg && ffmpeg.stdin.writable) {
                ffmpeg.stdin.write(data);
            }
        }
    });

    ws.on('close', () => {
        console.log(`❌ WebSocket zavřeno${camId ? ` (${camId})` : ''}`);

        if (ffmpeg) {
            console.log(`⏹️ Zastavuji FFmpeg pro ${camId}`);
            ffmpeg.stdin.end();
            ffmpeg.kill('SIGTERM');
            activeFFmpegProcesses.delete(camId);
        }
    });

    ws.on('error', (error) => {
        console.error('❌ WebSocket error:', error.message);
    });
});

function startFFmpeg(camId) {
    console.log(`🎬 Spouštím FFmpeg pro ${camId}`);

    const ffmpegArgs = [
        // Input - WebM chunks from browser
        '-re',  // Read input at native frame rate
        '-f', 'webm',
        '-i', 'pipe:0',

        // Re-encode for RTMP
        '-c:v', 'libx264',
        '-preset', 'veryfast',
        '-tune', 'zerolatency',
        '-b:v', '2500k',
        '-maxrate', '2500k',
        '-bufsize', '5000k',
        '-pix_fmt', 'yuv420p',
        '-g', '60',
        '-keyint_min', '60',
        '-profile:v', 'baseline',
        '-level', '3.0',

        // Audio
        '-c:a', 'aac',
        '-b:a', '128k',
        '-ar', '48000',
        '-ac', '2',

        // Output - RTMP stream
        '-f', 'flv',
        `${NGINX_RTMP_URL}/${camId}`
    ];

    const ffmpeg = spawn('ffmpeg', ffmpegArgs, {
        stdio: ['pipe', 'pipe', 'pipe']
    });

    // Handle stdin errors
    ffmpeg.stdin.on('error', (err) => {
        if (err.code !== 'EPIPE' && err.code !== 'EOF') {
            console.error(`❌ FFmpeg stdin error for ${camId}:`, err.message);
        }
    });

    ffmpeg.stderr.on('data', (data) => {
        const output = data.toString();
        // Log důležité FFmpeg zprávy
        if (output.includes('Error') || output.includes('failed') || output.includes('Invalid') ||
            output.includes('Stream #') || output.includes('Input #') || output.includes('Output #')) {
            console.log(`📹 FFmpeg ${camId}:`, output.trim());
        }
    });

    ffmpeg.on('exit', (code, signal) => {
        if (code !== 0 && code !== null) {
            console.log(`⏹️ FFmpeg ${camId} ukončen (code=${code}, signal=${signal})`);
        }
        activeFFmpegProcesses.delete(camId);
    });

    ffmpeg.on('error', (error) => {
        console.error(`❌ FFmpeg ${camId} error:`, error.message);
    });

    console.log(`✅ FFmpeg ${camId} spuštěn → ${NGINX_RTMP_URL}/${camId}`);

    return ffmpeg;
}

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('');
    console.log('🛑 Zastavuji upload server...');

    // Zastavit všechny FFmpeg procesy
    for (const [camId, ffmpeg] of activeFFmpegProcesses) {
        console.log(`⏹️ Zastavuji FFmpeg pro ${camId}`);
        ffmpeg.stdin.end();
        ffmpeg.kill('SIGTERM');
    }

    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('🛑 Zastavuji upload server...');

    for (const [camId, ffmpeg] of activeFFmpegProcesses) {
        ffmpeg.stdin.end();
        ffmpeg.kill('SIGTERM');
    }

    process.exit(0);
});
