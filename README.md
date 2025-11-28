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

---

## 🎯 Přehled systému

**MDS Multi-Presenter Streaming System** je komplexní řešení pro živé vysílání, které umožňuje:

- ✅ **Až 6 současných prezentujících** s kamerami a mikrofony
- ✅ **Server-side video kompozice** do jednoho mřížkového zobrazení
- ✅ **HLS adaptivní streaming** s 3 kvalitativními variantami (720p, 480p, 360p)
- ✅ **DVR funkce** - možnost vrátit se až 20 minut zpět
- ✅ **Responzivní webové rozhraní** pro presentery i viewery
- ✅ **Ovládání mikrofonu** (mute/unmute) pro presentery
- ✅ **Automatický a manuální výběr kvality** pro viewery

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

---

## 🔧 Technické detaily

### HLS Varianty

| Varianta | Rozlišení | Bitrate Video | Bitrate Audio | Codec Video | Codec Audio |
|----------|-----------|---------------|---------------|-------------|-------------|
| Vysoká   | 1280x720  | 2.8 Mbps      | 128 kbps      | H.264 Main  | AAC         |
| Střední  | 854x480   | 1.6 Mbps      | 128 kbps      | H.264 Main  | AAC         |
| Nízká    | 640x360   | 800 kbps      | 96 kbps       | H.264 Baseline | AAC      |

### DVR Parametry

- **Segment délka:** 4 sekundy
- **Počet segmentů:** 300
- **Celková délka bufferu:** 1200 sekund (20 minut)
- **Strategie:** `delete_segments` (automatické mazání starých)

### Grid Layouty

| Počet kamer | Layout | Velikost gridu | Rozlišení dlaždice |
|-------------|--------|----------------|--------------------|
| 1           | 1x1    | 1280x720       | 1280x720           |
| 2           | 2x1    | 1920x720       | 640x360            |
| 3           | 3x1    | 1920x720       | 640x360            |
| 4           | 2x2    | 1920x720       | 640x360            |
| 5           | 3x2    | 1920x720       | 640x360            |
| 6           | 3x2    | 1920x720       | 640x360            |

### Jména presenterů

Můžete upravit jména presenterů v souboru `nginx/grid-controller.js`:

```javascript
const NAME_BY_CAM = {
    cam1: 'Martin',
    cam2: 'Mára',
    cam3: 'Libuška',
    cam4: 'Přednášející 4',
    cam5: 'Přednášející 5',
    cam6: 'Přednášející 6'
};
```

---

## 🧪 Testování

### Testovací scénář 1: Jeden presenter

1. Spusťte systém pomocí `start-complete-system.bat`
2. Otevřete presenter: `http://localhost:8081/presenter.html`
3. Přihlaste se s kódem `mds2025`
4. Spusťte stream
5. Otevřete viewer: `http://localhost:8081/viewer.html`
6. Měli byste vidět fullscreen (1280x720) zobrazení presentera

**Očekávaný výsledek:**
- Grid controller log: "Layout: 1x1 (fullscreen)"
- HLS stream dostupný na `http://localhost:8081/hls/master.m3u8`
- Viewer zobrazuje stream s možností DVR

### Testovací scénář 2: Více presenterů (2-6)

1. Otevřete 3 okna presentera v různých prohlížečích/incognito
2. Přihlaste se s různými jmény
3. Spusťte streamy ve všech oknech
4. Otevřete viewer

**Očekávaný výsledek:**
- Grid controller log: "Layout: 3x1" nebo "3x2"
- Viewer zobrazuje mřížku se všemi presentery
- Jména presenterů zobrazena v levém dolním rohu každé dlaždice

### Testovací scénář 3: DVR funkce

1. Spusťte stream s alespoň jedním presenterem
2. Nechte běžet minimálně 2 minuty
3. Ve vieweru klikněte "⏪ -30s"
4. Přehrávač by se měl vrátit o 30 sekund zpět

**Očekávaný výsledek:**
- Přehrávač přehrává starší obsah
- Můžete kliknout "🔴 LIVE" pro návrat na živý přenos

### Testovací scénář 4: Adaptivní kvalita

1. Spusťte stream
2. Ve vieweru otevřete výběr kvality
3. Měli byste vidět 3 varianty: 720p, 480p, 360p
4. Vyberte manuálně 360p
5. Stream by měl přepnout na nižší kvalitu

**Očekávaný výsledek:**
- Přehrávač přepne na nižší bitrate
- Informace o kvalitě se aktualizuje

### Testovací scénář 5: Dynamická mřížka

1. Spusťte 2 presentery → měli byste vidět layout 2x1
2. Přidejte 3. presentera → layout se změní na 3x1
3. Přidejte 4. presentera → layout se změní na 2x2
4. Zastavte jednoho presentera → layout se přepočítá

**Očekávaný výsledek:**
- Grid controller log: "UPDATE #X - Změna aktivních kamer"
- FFmpeg se restartuje s novým layoutem
- Viewer vidí aktualizovanou mřížku (může trvat 4-10s kvůli HLS segmentům)

---

## 🛠️ Řešení problémů

### Problem: "Node.js není nainstalováno"

**Řešení:**
- Stáhněte Node.js z https://nodejs.org/
- Nainstalujte LTS verzi
- Restartujte terminál/CMD
- Ověřte: `node --version`

### Problem: "FFmpeg není nainstalováno nebo není v PATH"

**Řešení:**
- Stáhněte FFmpeg z https://ffmpeg.org/download.html
- Rozbalte do složky (např. `C:\ffmpeg`)
- Přidejte do PATH:
  - Systém → Pokročilé nastavení → Proměnné prostředí
  - Path → Upravit → Nová → `C:\ffmpeg\bin`
- Restartujte terminál
- Ověřte: `ffmpeg -version`

### Problem: "Cannot GET /hls/master.m3u8"

**Příčina:** Grid controller nebyl spuštěn nebo nejsou žádní aktivní presenteři

**Řešení:**
1. Zkontrolujte, že běží grid-controller.js
2. Zkontrolujte, že je spuštěn alespoň jeden presenter stream
3. Počkejte 5-10 sekund na první HLS segmenty
4. Zkontrolujte `nginx/temp/tmp_hls/` - měly by být soubory .m3u8 a .ts

### Problem: "WebSocket connection failed"

**Příčina:** Signaling nebo Upload server neběží

**Řešení:**
1. Zkontrolujte, že běží `signaling-server.js` (port 3000)
2. Zkontrolujte, že běží `upload-server.js` (port 3001)
3. Zkontrolujte konzoli serveru pro chybové hlášky
4. Zkontrolujte firewall - musí povolit porty 3000, 3001, 8081

### Problem: "Viewer zobrazuje černou obrazovku"

**Možné příčiny:**

1. **HLS stream ještě není připraven:**
   - Počkejte 5-10 sekund po spuštění presentera
   - Zkontrolujte grid-controller log: mělo by být "▶️ SPOUŠTÍM FFMPEG GRID"

2. **Problém s codecem:**
   - Otevřete browser console (F12)
   - Hledejte chyby typu "codec not supported"
   - Safari má omezenou podporu - zkuste Chrome/Firefox

3. **NGINX neposkytuje HLS soubory:**
   - Zkontrolujte `http://localhost:8081/hls/master.m3u8` v prohlížeči
   - Měli byste vidět playlist (text soubor)

### Problem: "DVR nefunguje - nelze se vrátit zpět"

**Příčina:** Stream běží kratší dobu než požadovaný návrat

**Řešení:**
- Pro test "-30s" nechte stream běžet minimálně 40 sekund
- Pro test "-5min" nechte stream běžet minimálně 6 minut
- DVR buffer se postupně naplňuje až do 20 minut

### Problem: "Vysoké CPU využití"

**Příčina:** FFmpeg enkódování 3 variant pro 6 kamer je náročné

**Možná řešení:**
1. Snižte počet aktivních presenterů
2. V `grid-controller.js` změňte preset z `veryfast` na `ultrafast`
3. Snižte bitrate variant
4. Použijte výkonnější CPU
5. Zvažte hardware enkódování (pokud je dostupné)

### Problem: "Port 8081 již používán"

**Řešení:**
1. Zjistěte, co port používá: `netstat -ano | findstr :8081`
2. Ukončete proces nebo změňte port v `nginx/conf/nginx.conf`

---

## 📞 Podpora

Tento projekt byl vytvořen jako týmový projekt pro předmět Multimediální služby 2025.

V případě problémů:
1. Zkontrolujte tuto dokumentaci
2. Zkontrolujte logy jednotlivých serverů
3. Otevřete browser console (F12) pro chyby na klientovi

---

## 📄 Licence

Projekt vytvořen pro vzdělávací účely - Multimediální služby 2025.

---

## ✅ Checklist splnění požadavků zadání

- ✅ Použití MediaStream API pro přístup ke kameře a mikrofonu
- ✅ Server-side kompozice videa do jednoho streamu
- ✅ HLS adaptivní streaming s minimálně 3 variantami (720p, 480p, 360p)
- ✅ DVR funkce - možnost vrátit se v čase (20 minut buffer)
- ✅ Použití NGINX RTMP modulu
- ✅ Responzivní webové rozhraní pro presentery i viewery
- ✅ Funkce mute/unmute mikrofonu pro presentery
- ✅ Automatický a manuální výběr kvality pro viewery
- ✅ Dokumentace (README.md) s kroky ke spuštění
- ✅ Jednoduché pokyny pro publikující (presentery)

---

**Poslední aktualizace:** 2025-11-27
