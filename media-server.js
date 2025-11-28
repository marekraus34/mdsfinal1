// Media Server - WebRTC to RTMP Bridge
// Přijímá WebRTC streamy od presenterů a převádí je na RTMP pro NGINX

const { spawn } = require('child_process');
const wrtc = require('wrtc');

// Mapa aktivních FFmpeg procesů: { camId: { ffmpeg, pc } }
const activeStreams = new Map();

const NGINX_RTMP_URL = 'rtmp://localhost:1936/live';

class WebRTCToRTMPBridge {
    constructor(camId, presenterName) {
        this.camId = camId;
        this.presenterName = presenterName;
        this.pc = null;
        this.ffmpeg = null;
        this.audioStream = null;
        this.videoStream = null;
    }

    // Vytvoření peer connection
    async createPeerConnection() {
        console.log(`📡 Vytvářím peer connection pro ${this.camId}`);

        this.pc = new wrtc.RTCPeerConnection({
            iceServers: [
                { urls: 'stun:stun.l.google.com:19302' }
            ]
        });

        // Při příjmu tracku
        this.pc.ontrack = (event) => {
            console.log(`📺 Přijat ${event.track.kind} track od ${this.camId}`);

            if (event.track.kind === 'video') {
                this.videoStream = event.streams[0];
            } else if (event.track.kind === 'audio') {
                this.audioStream = event.streams[0];
            }

            // Pokud máme video i audio, spusť FFmpeg
            if (this.videoStream && this.audioStream) {
                this.startFFmpeg();
            }
        };

        this.pc.oniceconnectionstatechange = () => {
            console.log(`🔗 ICE state ${this.camId}: ${this.pc.iceConnectionState}`);

            if (this.pc.iceConnectionState === 'disconnected' ||
                this.pc.iceConnectionState === 'failed') {
                this.cleanup();
            }
        };

        return this.pc;
    }

    // Spuštění FFmpeg pro převod WebRTC → RTMP
    startFFmpeg() {
        console.log(`🎬 Spouštím FFmpeg pro ${this.camId} → ${NGINX_RTMP_URL}/${this.camId}`);

        // FFmpeg příkaz pro převod WebRTC MediaStream → RTMP
        const ffmpegArgs = [
            '-f', 'lavfi',
            '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
            '-f', 'rawvideo',
            '-pix_fmt', 'yuv420p',
            '-s', '1280x720',
            '-r', '30',
            '-i', '-',

            // Video encoding
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-tune', 'zerolatency',
            '-b:v', '2500k',
            '-maxrate', '2500k',
            '-bufsize', '5000k',
            '-pix_fmt', 'yuv420p',
            '-g', '60',
            '-keyint_min', '60',

            // Audio encoding
            '-c:a', 'aac',
            '-b:a', '128k',
            '-ar', '48000',
            '-ac', '2',

            // Output
            '-f', 'flv',
            `${NGINX_RTMP_URL}/${this.camId}`
        ];

        this.ffmpeg = spawn('ffmpeg', ffmpegArgs, {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        this.ffmpeg.stderr.on('data', (data) => {
            const output = data.toString();
            if (output.includes('Error') || output.includes('failed')) {
                console.error(`❌ FFmpeg ${this.camId}:`, output.trim());
            }
        });

        this.ffmpeg.on('exit', (code) => {
            if (code !== 0) {
                console.log(`⏹️ FFmpeg ${this.camId} ukončen (code=${code})`);
            }
        });

        // POZNÁMKA: V produkční verzi by zde bylo napojení MediaStream → FFmpeg stdin
        // To vyžaduje node-canvas nebo jiný nástroj pro získání raw video framů
        console.log(`⚠️ UPOZORNĚNÍ: FFmpeg bridge vyžaduje node-webrtc s canvas supportem`);
        console.log(`   Pro plnou funkcionalitu je potřeba: npm install wrtc canvas`);
    }

    // Zpracování WebRTC offer
    async handleOffer(offer) {
        try {
            await this.pc.setRemoteDescription(offer);
            const answer = await this.pc.createAnswer();
            await this.pc.setLocalDescription(answer);
            return this.pc.localDescription;
        } catch (error) {
            console.error(`❌ Chyba při zpracování offer ${this.camId}:`, error);
            throw error;
        }
    }

    // Přidání ICE kandidáta
    async addIceCandidate(candidate) {
        try {
            await this.pc.addIceCandidate(candidate);
        } catch (error) {
            console.error(`❌ Chyba při přidání ICE kandidáta ${this.camId}:`, error);
        }
    }

    // Cleanup
    cleanup() {
        console.log(`🧹 Cleanup ${this.camId}`);

        if (this.ffmpeg) {
            this.ffmpeg.kill('SIGTERM');
            this.ffmpeg = null;
        }

        if (this.pc) {
            this.pc.close();
            this.pc = null;
        }

        activeStreams.delete(this.camId);
    }
}

// Export pro použití v signaling serveru
module.exports = {
    WebRTCToRTMPBridge,
    activeStreams
};

// Standalone test
if (require.main === module) {
    console.log('╔═══════════════════════════════════════════════════════════╗');
    console.log('║       MDS Media Server - WebRTC to RTMP Bridge           ║');
    console.log('╚═══════════════════════════════════════════════════════════╝');
    console.log('');
    console.log('⚠️  POZNÁMKA: Tento modul vyžaduje @koush/wrtc nebo wrtc package');
    console.log('   npm install wrtc');
    console.log('');
    console.log('📡 Server připraven přijímat WebRTC streamy...');
    console.log('🎯 Target RTMP: ' + NGINX_RTMP_URL);
    console.log('');
}
