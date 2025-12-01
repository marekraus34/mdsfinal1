# MDS Multi-Presenter Streaming System
## Multimediální služby - Týmový projekt 2025

Systém pro živé vysílání s podporou až 6 současných prezentujících, server-side video kompozici a HLS adaptivním streamingem s DVR funkcionalitou.

---

## 📋 Obsah

1. [Přehled systému](#přehled-systému)
2. [Požadavky](#požadavky)
3. [Instalace](#instalace)
4. [Spuštění systému](#spuštění-systému)
5. [Návod k použití](#návod-k-použití)
6. [Architektura](#architektura)
7. [Technické detaily](#technické-detaily)
8. [Testování](#testování)
9. [Řešení problémů](#řešení-problémů)


### Klíčové technologie

- **MediaStream API** - přístup ke kameře a mikrofonu v prohlížeči
- **MediaRecorder API** - záznam média do WebM chunků
- **WebSocket** - real-time komunikace a přenos média
- **FFmpeg** - video transcoding a kompozice
- **NGINX RTMP Module** - RTMP streaming server
- **HLS (HTTP Live Streaming)** - adaptivní streaming protokol
- **Video.js** - HTML5 video přehrávač s HLS podporou
- **Node.js** - backend servery

---

## 💻 Požadavky

### Software

1. **Node.js** (verze 14 nebo vyšší)
   - Stáhnout z: https://nodejs.org/

2. **FFmpeg** (s podporou libx264 a AAC)
   - Windows: https://ffmpeg.org/download.html
   - Přidat do PATH proměnné prostředí

3. **NGINX s RTMP modulem**
   - Již zahrnuto v projektu (`nginx/`)

### Hardware

- **Pro presentery:**
  - Webkamera (nebo vestavěná kamera)
  - Mikrofon (nebo vestavěný mikrofon)
  - Moderní webový prohlížeč (Chrome, Firefox, Edge)

- **Pro server:**
  - CPU: min. 4 jádra (doporučeno 8+ jader pro 6 současných streamů)
  - RAM: min. 8 GB (doporučeno 16 GB)
  - Síť: min. 100 Mbps upload/download

### Webový prohlížeč

- Google Chrome 90+ (doporučeno)
- Mozilla Firefox 88+
- Microsoft Edge 90+
- Safari 14+ (s omezenou podporou WebM)

---

## 📦 Instalace

### 1. Stažení projektu

```bash
# Pokud používáte Git
git clone <repository-url>
cd MDS-project-main

# Nebo rozbalte ZIP archiv
```

### 2. Instalace Node.js závislostí

```bash
npm install ws
```

Tato příkaz nainstaluje WebSocket knihovnu potřebnou pro signaling a upload servery.

### 3. Ověření FFmpeg

```bash
ffmpeg -version
```

Měli byste vidět informace o verzi FFmpeg s podporou libx264 a AAC.

### 4. Struktura projektu

```
MDS-project-main/
├── nginx/                          # NGINX server s RTMP modulem
│   ├── NGINX.exe                   # NGINX executable
│   ├── conf/
│   │   └── nginx.conf              # Konfigurace RTMP + HTTP
│   ├── site/                       # Webové soubory
│   │   ├── presenter.html          # UI pro presentery
│   │   ├── presenter.js            # MediaRecorder stream logic
│   │   ├── viewer.html             # UI pro viewery
│   │   └── viewer-hls.js           # HLS přehrávač s DVR
│   ├── temp/
│   │   └── tmp_hls/                # HLS segmenty (vytvoří se automaticky)
│   └── grid-controller.js          # FFmpeg kompozice + HLS enkódování
├── signaling-server.js             # WebSocket signaling (ws://3000)
├── upload-server.js                # Media chunks → RTMP (ws://3001)
├── start-complete-system.bat       # Spouštěcí skript pro Windows
└── README.md                       # Tento soubor
```

---

## 🚀 Spuštění systému

### Automatické spuštění (Windows)

Nejjednodušší způsob - spustit vše jedním kliknutím:

```bash
start-complete-system.bat
```

Tento skript postupně spustí:
1. NGINX server (RTMP + HTTP)
2. Signaling Server (WebSocket koordinace)
3. Upload Server (Media chunks → RTMP)
4. Grid Controller (FFmpeg kompozice → HLS)

### Manuální spuštění

Pokud potřebujete spouštět jednotlivé komponenty zvlášť:

#### 1. NGINX Server

```bash
cd nginx
NGINX.exe
```

- RTMP server: `rtmp://localhost:1936/live`
- HTTP server: `http://localhost:8081`

#### 2. Signaling Server

```bash
node signaling-server.js
```

- WebSocket: `ws://localhost:3000`

#### 3. Upload Server

```bash
node upload-server.js
```

- WebSocket: `ws://localhost:3001`

#### 4. Grid Controller

```bash
cd nginx
node grid-controller.js
```

- Vstup: RTMP streamy z `rtmp://localhost:1936/live/cam[1-6]`
- Výstup: HLS na `http://localhost:8081/hls/master.m3u8`

---

## 📖 Návod k použití

### Pro Presentery (Přednášející)

1. **Otevřete presenter interface:**
   ```
   http://localhost:8081/presenter.html
   ```

2. **Přihlášení:**
   - Zadejte své jméno (např. "Martin")
   - Zadejte kód místnosti: `mds2025`
   - Klikněte na **"Připojit se"**

3. **Povolení kamery a mikrofonu:**
   - Prohlížeč požádá o povolení přístupu
   - Klikněte na **"Povolit"**

4. **Zahájení streamu:**
   - Klikněte na **"Spustit stream"**
   - Status se změní na 🟢 Online
   - Váš stream se automaticky přidá do gridu

5. **Ovládání mikrofonu:**
   - Klikněte na **"🎤 Ztlumit mikrofon"** pro vypnutí zvuku
   - Klikněte znovu pro zapnutí

6. **Ukončení streamu:**
   - Klikněte na **"Zastavit stream"**
   - Nebo zavřete okno prohlížeče
  



### Pro Viewery (Diváky)

1. **Otevřete viewer interface:**
   ```
   http://localhost:8081/viewer.html
   ```

2. **Přihlášení:**
   - Zadejte své jméno
   - Zadejte kód místnosti: `mds2025`
   - Klikněte na **"Připojit se"**

3. **Sledování streamu:**
   - HLS přehrávač se spustí automaticky
   - Vidíte mřížku všech aktivních presenterů
   - Stream se přizpůsobuje kvalitě připojení

4. **Ovládání přehrávače:**
   - **▶️ Spustit** - spuštění přehrávání
   - **⏸️ Pauza** - pozastavení přehrávání
   - **🔴 LIVE** - skok na živý přenos
   - **⏪ -30s** - vrátit se o 30 sekund zpět
   - **⏪ -5min** - vrátit se o 5 minut zpět

5. **Výběr kvality:**
   - **Auto (adaptivní)** - automatický výběr podle rychlosti připojení
   - **720p HD** - vysoká kvalita (2.8 Mbps)
   - **480p SD** - střední kvalita (1.6 Mbps)
   - **360p** - nízká kvalita (800 kbps)
  

- Když se stream nechce načíst na straně viewera tak refreshnout stránku

### Poznámky k DVR funkci

- DVR buffer uchovává **20 minut** historie streamu
- Můžete se kdykoli vrátit zpět během těchto 20 minut
- Po 20 minutách se nejstarší segmenty automaticky mažou
- Každý segment má délku **4 sekundy**

---

## 🏗️ Architektura

### Datový tok

```
┌─────────────────────────────────────────────────────────────────┐
│                    PRESENTER (Browser)                          │
│  MediaStream API → MediaRecorder (WebM) → WebSocket chunks      │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│               UPLOAD SERVER (Node.js - Port 3001)               │
│     WebSocket → FFmpeg (WebM → FLV) → RTMP output               │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│          NGINX RTMP SERVER (Port 1936 - application/live)       │
│              Streamy: cam1, cam2, cam3, cam4, cam5, cam6        │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│             GRID CONTROLLER (Node.js + FFmpeg)                  │
│  Polling /stats → Detekce aktivních kamer                       │
│  FFmpeg xstack → Video kompozice (1-6 kamer)                    │
│  FFmpeg drawtext → Jména presenterů                             │
│  FFmpeg multi-variant encoding → HLS (720p, 480p, 360p)         │
│  DVR: 300 segmentů × 4s = 20 minut                              │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│          HLS OUTPUT (nginx/temp/tmp_hls/)                       │
│  master.m3u8 → Variant playlists                                │
│  stream_0.m3u8 (720p), stream_1.m3u8 (480p), stream_2.m3u8 (360p)│
│  .ts segmenty (mazány po 20 minutách)                           │
└────────────────────────────┬────────────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│                    VIEWER (Browser)                             │
│  Video.js → HLS playback → Adaptive quality switching           │
│  DVR controls → Seek v bufferu                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Komponenty systému

1. **Signaling Server (port 3000)**
   - WebSocket server pro koordinaci presenterů a viewerů
   - Správa až 6 presenterů (cam1-cam6)
   - Broadcast seznamu aktivních presenterů

2. **Upload Server (port 3001)**
   - Příjem MediaRecorder chunků přes WebSocket
   - FFmpeg konverze WebM → RTMP FLV
   - Jeden FFmpeg proces pro každého presentera

3. **NGINX RTMP Server (port 1936)**
   - RTMP aplikace `live` pro příjem streamů
   - HTTP server (port 8081) pro web UI a HLS
   - XML stats endpoint `/stats`

4. **Grid Controller**
   - Polling NGINX /stats každých 5 sekund
   - Dynamická detekce aktivních kamer
   - FFmpeg restart při změně počtu kamer
   - Video kompozice pomocí `xstack` filtru
   - Multi-variant HLS enkódování

