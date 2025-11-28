# MDS WebRTC Multi-Presenter System

## 📋 Popis systému

Nový systém umožňuje až **6 presenterů** současně streamovat přes WebRTC. Jejich streamy se automaticky zobrazují v gridu ve vieweru.

### Architektura:
```
Presenter 1 (WebRTC) ─┐
Presenter 2 (WebRTC) ─┤
Presenter 3 (WebRTC) ─┼──> Signaling Server ──> Viewer (Grid zobrazení)
Presenter 4 (WebRTC) ─┤
Presenter 5 (WebRTC) ─┤
Presenter 6 (WebRTC) ─┘
```

## 🚀 Jak to spustit

### 1. Spustit Signaling Server
V kořenovém adresáři projektu:
```bash
node signaling-server.js
```

Server poběží na `ws://localhost:3000`

### 2. Otevřít Presenter stránky
Otevři v prohlížeči (každý presenter vlastní okno/záložka):

```
http://localhost:8081/presenter.html
```

- Každý presenter zadá **své jméno** (např. "Martin", "Jana", "Petr")
- Zadá **kód místnosti**: `mds2025`
- Povolí přístup ke kameře a mikrofonu
- Server mu automaticky přiřadí ID: `cam1`, `cam2`, `cam3`, atd.
- Klikne na **"Spustit stream"**

### 3. Otevřít Viewer stránku
```
http://localhost:8081/viewer.html
```

- Zadej své jméno
- Zadej kód místnosti: `mds2025`
- Po přihlášení uvidíš **dynamický grid** s všemi aktivními presentery
- Grid se automaticky upravuje podle počtu presenterů:
  - 1 presenter = 1x1 (fullscreen)
  - 2 presenters = 2x1
  - 3-4 presenters = 2x2
  - 5-6 presenters = 3x2

## 📁 Upravené soubory

### 1. `signaling-server.js`
- ✅ Podpora až 6 presenterů současně
- ✅ Automatické přiřazování `camId` (cam1-cam6)
- ✅ Broadcast seznamu aktivních presenterů
- ✅ Směrování WebRTC zpráv (offer/answer/ice) mezi presentery a viewery

### 2. `nginx/site/presenter.html` + `presenter.js`
- ✅ Presenter dostane automaticky přiřazené `camId` od serveru
- ✅ Zobrazení vlastního `camId` v UI
- ✅ WebRTC streaming s from/to parametry

### 3. `nginx/site/viewer.html` + `viewer.js`
- ✅ Kompletně přepsáno pro multi-stream podporu
- ✅ Dynamický grid layout pro 1-6 videí
- ✅ Každý presenter má vlastní WebRTC peer connection
- ✅ Automatické přidávání/odebírání videí při připojení/odpojení presenterů
- ✅ Status indikátory pro každý stream (🟢 LIVE, 🟡 Připojování, 🔴 Offline)

## 🎮 Ovládání

### Presenter:
- **Spustit stream** - začne vysílat video/audio
- **Zastavit stream** - ukončí vysílání
- **Změnit kameru/mikrofon** - výběr ze seznamu zařízení

### Viewer:
- **Automatické připojení** - po přihlášení se automaticky připojí ke všem presenterům
- **Dynamický grid** - layout se automaticky upravuje
- **Seznam presenterů** - vidíš kdo je online

## 🔧 Technické detaily

### WebRTC Flow:
1. Presenter se připojí → dostane `camId` (cam1-cam6)
2. Viewer se připojí → dostane seznam aktivních presenterů
3. Presenter vytvoří WebRTC **offer** → pošle přes WS
4. Viewer přijme **offer** → vytvoří **answer** → pošle zpět
5. **ICE kandidáty** se vyměňují obousměrně
6. WebRTC spojení navázáno → stream flow začíná

### Signaling protokol:
```javascript
// JOIN
{ type: 'join', role: 'presenter', name: 'Martin' }
→ { type: 'joined', role: 'presenter', camId: 'cam1' }

// PRESENTER LIST
{ type: 'presenter-list', presenters: [
  { camId: 'cam1', name: 'Martin' },
  { camId: 'cam2', name: 'Jana' }
]}

// OFFER
{ type: 'offer', from: 'cam1', to: 'viewer', sdp: {...} }

// ANSWER
{ type: 'answer', from: 'viewer_xyz', to: 'cam1', sdp: {...} }

// ICE
{ type: 'ice', from: 'cam1', to: 'viewer', candidate: {...} }
```

## 🐛 Troubleshooting

### Presenter se nemůže připojit:
- ✅ Zkontroluj, že běží signaling server na portu 3000
- ✅ Ověř, že máš povolený přístup ke kameře/mikrofonu
- ✅ Maximum je 6 presenterů - pokud je plno, odpoj někoho

### Viewer nevidí video:
- ✅ Zkontroluj konzoli v Developer Tools (F12)
- ✅ Ověř, že presenter má **zapnutý stream** (tlačítko "Spustit stream")
- ✅ Počkej pár sekund na navázání WebRTC spojení
- ✅ Zkontroluj firewall/antivirus

### Video je sekané:
- ✅ WebRTC vyžaduje dobré síťové spojení
- ✅ Na lokální síti by mělo být bez problémů
- ✅ Pro internet potřebuješ TURN server (Coturn)

## 📊 Porovnání se starým systémem

### Starý systém (RTMP):
```
FFmpeg kamery → NGINX RTMP → Grid Controller → HLS → Viewer
```
- ❌ Vyžaduje FFmpeg pro simulaci kamer
- ❌ Vyšší latence (HLS buffering)
- ❌ Složitá konfigurace

### Nový systém (WebRTC):
```
Presenters (reální kamery) → Signaling Server → Viewer
```
- ✅ Přímo reálné kamery z prohlížeče
- ✅ Nízká latence (< 1s)
- ✅ Jednodušší setup

## 🎯 Další možnosti rozšíření

1. **Recording** - přidat MediaRecorder API pro záznam streamů
2. **Chat** - přidat textový chat mezi presentery a viewery
3. **Screen sharing** - možnost sdílet obrazovku místo kamery
4. **Quality control** - adaptivní kvalita podle bandwidth
5. **TURN server** - pro fungování přes internet (Coturn)

## 📝 Poznámky

- Maximální počet presenterů: **6** (nastavitelné v `signaling-server.js`)
- Kód místnosti: `mds2025` (změnit v HTML/JS)
- WebRTC používá STUN servery Google pro NAT traversal
- Pro production nasazení doporučuji přidat TURN server

---

Vytvořeno pro MDS projekt 2025
