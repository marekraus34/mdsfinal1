# 🧪 Testovací scénáře

## Rychlý test systému

### Test 1: Jeden presenter + jeden viewer
1. Spusť `start-webrtc-system.bat`
2. Otevři **presenter.html** v jednom okně prohlížeče
   - Zadej jméno: "Martin"
   - Kód: mds2025
   - Povol kameru/mikrofon
   - Klikni "Spustit stream"
3. Otevři **viewer.html** v jiném okně
   - Zadej jméno: "Jana"
   - Kód: mds2025
4. ✅ Měl bys vidět jeden video stream v gridu

### Test 2: Tři presenters + jeden viewer
1. Otevři 3x **presenter.html** (3 různá okna/záložky)
   - Presenter 1: "Martin"
   - Presenter 2: "Jana"
   - Presenter 3: "Petr"
2. U všech klikni "Spustit stream"
3. Otevři **viewer.html**
4. ✅ Měl bys vidět grid 2x2 se třemi videi

### Test 3: Maximum presenterů (6)
1. Otevři 6x **presenter.html**
2. U všech spusť stream
3. Otevři viewer
4. ✅ Měl bys vidět grid 3x2 se šesti videi

### Test 4: Dynamické připojení/odpojení
1. Spusť viewer
2. Postupně otevírej presentery (1, pak 2, pak 3...)
3. ✅ Grid by se měl dynamicky přizpůsobovat
4. Zavři některého presentera
5. ✅ Video by mělo zmizet z gridu

### Test 5: Překročení limitu
1. Otevři 6 presenterů (naplň kapacitu)
2. Zkus otevřít 7. presentera
3. ✅ Měl bys dostat chybu: "Maximum počet presenterů (6) byl dosažen"

## 🔍 Co sledovat v konzoli

### V signaling serveru:
```
✅ Presenter připojen jako cam1 (Martin)
   Aktivní presenters: 1/6
👁️ Viewer připojen (celkem 1 viewerů)
📤 OFFER: cam1 → viewer
📥 ANSWER: viewer_xyz → cam1
```

### V presenter konzoli (F12):
```
WS: připojeno k signaling serveru
✅ Přiřazeno ID: cam1
🎬 Stream zahájen
WebRTC: offer odeslán od cam1 k viewerům
WebRTC state: connected
```

### V viewer konzoli (F12):
```
🔗 WS: připojeno k signaling serveru
📋 Seznam presenterů: [{camId: "cam1", name: "Martin"}]
🔗 Vytvářím peer connection pro cam1 (Martin)
📥 Přijat offer od cam1
📤 Answer odeslán pro cam1
📺 Přijat track od cam1: video
WebRTC cam1: connected
```

## 🐛 Častí problémy a řešení

### "Cannot read property of null"
- Problém: Element v HTML neexistuje
- Řešení: Zkontroluj, že máš správnou verzi HTML souborů

### "WebSocket connection failed"
- Problém: Signaling server neběží
- Řešení: Spusť `node signaling-server.js`

### "NotAllowedError: Permission denied"
- Problém: Přístup ke kameře zamítnut
- Řešení: Povol kameru v nastavení prohlížeče

### Video se nezobrazuje
- Problém: WebRTC spojení nenavázáno
- Řešení:
  1. Zkontroluj konzoli (F12)
  2. Ověř, že presenter kliknul na "Spustit stream"
  3. Počkej 5-10 sekund (ICE kandidáti)
  4. Restartuj presenter i viewer

### "ICE failed" nebo "disconnected"
- Problém: Síťová konektivita
- Řešení:
  1. Na lokální síti by mělo fungovat bez problémů
  2. Zkontroluj firewall
  3. Pro internet potřebuješ TURN server

## 📊 Měření výkonu

### Latence:
- **WebRTC**: < 1 sekunda (ideálně 200-500ms)
- Pro test: klikni před kamerou a sleduj zpoždění

### CPU využití:
- 1 presenter: ~5-10%
- 6 presenterů: ~30-50%
- Viewer: ~10-20% (závisí na počtu streamů)

### Síťové požadavky:
- 1 HD stream (720p): ~2-3 Mbps
- 6 HD streamů: ~12-18 Mbps celkem

## ✅ Checklist před odevzdáním

- [ ] Signaling server běží bez chyb
- [ ] Presenter se úspěšně připojí a dostane camId
- [ ] Viewer zobrazuje všechny presentery v gridu
- [ ] Dynamické připojení/odpojení funguje
- [ ] Status indikátory (🟢🟡🔴) se správně mění
- [ ] Grid layout se přizpůsobuje počtu presenterů
- [ ] Seznam presenterů se aktualizuje v reálném čase
- [ ] Maximální limit 6 presenterů je vynucen
- [ ] Konzole neobsahují kritické chyby

## 🎥 Demo scénář pro prezentaci

1. **Úvod** (30s)
   - Ukázat architekturu na tabuli/slajdu
   - Vysvětlit WebRTC vs. RTMP

2. **Live demo** (2-3 min)
   - Spustit systém přes bat soubor
   - Otevřít 1 presentera → ukázat přiřazení camId
   - Otevřít viewer → ukázat jeden stream
   - Postupně přidávat presentery (2, 3, 4...)
   - Ukázat dynamický grid layout
   - Zavřít jednoho presentera → ukázat odstranění z gridu

3. **Features** (1 min)
   - Ukázat status indikátory
   - Ukázat seznam aktivních presenterů
   - Zkusit překročit limit (7. presenter)

4. **Konzole** (30s)
   - Ukázat logy v signaling serveru
   - Ukázat WebRTC states v konzoli

---

Připraven pro testování! 🚀
