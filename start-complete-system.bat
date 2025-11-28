@echo off
echo ========================================
echo   MDS Complete System Startup
echo   Podle zadani tymo projektu 2025
echo ========================================
echo.

REM Kontrola Node.js
where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js neni nainstalovano!
    echo Stahnete z: https://nodejs.org/
    pause
    exit /b 1
)

REM Kontrola FFmpeg
where ffmpeg >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] FFmpeg neni nainstalovano nebo neni v PATH!
    echo Stahnete z: https://ffmpeg.org/download.html
    pause
    exit /b 1
)

echo [1/6] Kontrola zavislosti...
if not exist node_modules\ws (
    echo Instaluji zavislosti...
    call npm install ws
)

echo.
echo [2/6] Priprava slozek pro HLS...
if not exist nginx\temp\tmp_hls (
    mkdir nginx\temp\tmp_hls
)

echo.
echo [3/6] Spoustim NGINX server (RTMP + HTTP)...
cd nginx
start "MDS NGINX Server" cmd /k "NGINX.exe"
cd ..

timeout /t 2 /nobreak >nul

echo.
echo [4/6] Spoustim Signaling Server (WebSocket)...
start "MDS Signaling Server" cmd /k "node signaling-server.js"

timeout /t 2 /nobreak >nul

echo.
echo [5/6] Spoustim Upload Server (Media Chunks)...
start "MDS Upload Server" cmd /k "node upload-server.js"

timeout /t 2 /nobreak >nul

echo.
echo [6/6] Spoustim Grid Controller (FFmpeg HLS)...
cd nginx
start "MDS Grid Controller" cmd /k "node grid-controller.js"
cd ..

timeout /t 2 /nobreak >nul

echo.
echo ========================================
echo   SYSTEM USPESNE SPUSTEN!
echo ========================================
echo.
echo PRESENTER:
echo   http://localhost:8081/presenter.html
echo   - Zadej jmeno a kod: mds2025
echo   - Povol kameru a mikrofon
echo   - Klikni "Spustit stream"
echo.
echo VIEWER:
echo   http://localhost:8081/viewer.html
echo   - Zadej jmeno a kod: mds2025
echo   - HLS stream se spusti automaticky
echo.
echo HLS OUTPUT:
echo   http://localhost:8081/hls/master.m3u8
echo.
echo Pro zastaveni zavri vsechna okna nebo stiskni Ctrl+C
echo.
pause
