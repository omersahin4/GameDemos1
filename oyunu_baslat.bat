@echo off
setlocal
title Oyun Merkezi - AgyDemo Arcade
cd /d "%~dp0"

echo ==============================================================
echo   OYUN MERKEZI - AgyDemo Arcade
echo ==============================================================
echo.
echo Oyun Merkezi baslatiliyor... Kapatmak icin bu pencereyi kapatin veya Ctrl+C basin.
echo Adres: http://localhost:8000
echo.

where py >nul 2>&1
if %ERRORLEVEL% EQU 0 goto use_py

where python >nul 2>&1
if %ERRORLEVEL% EQU 0 goto use_python

where npx >nul 2>&1
if %ERRORLEVEL% EQU 0 goto use_npx

goto no_runtime

:use_py
echo [Sunucu] Python Launcher (py) ile baslatiliyor...
start "" "http://localhost:8000"
py -m http.server 8000
goto end

:use_python
echo [Sunucu] Python ile baslatiliyor...
start "" "http://localhost:8000"
python -m http.server 8000
goto end

:use_npx
echo [Sunucu] Node.js (npx serve) ile baslatiliyor...
start "" "http://localhost:8000"
npx serve -l 8000 .
goto end

:no_runtime
echo [HATA] Yerel sunucu baslatmak icin Python veya Node.js bulunamadi.
echo.
echo Lutfen asagidakilerden birini kurup tekrar deneyin:
echo   - Python 3: https://www.python.org/downloads/
echo   - Node.js:  https://nodejs.org/
echo.
pause
exit /b 1

:end
endlocal
