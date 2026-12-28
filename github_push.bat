@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ============================================================
echo   GitHub Guncelleme ve Gonderim Araci
echo ============================================================
echo.

where git >nul 2>&1
if errorlevel 1 (
    echo HATA: Git kurulu degil veya PATH icinde bulunamadi.
    echo Lutfen Git for Windows kurun: https://git-scm.com/download/win
    goto :end_error
)

if not exist ".git" (
    echo HATA: Bu klasorde .git bulunamadi.
    echo Once git init ve git remote add origin ... ile baglanti kurun.
    goto :end_error
)

echo Mevcut durum:
git status -s
echo.

set "HAS_CHANGES="
for /f "delims=" %%i in ('git status --porcelain') do set "HAS_CHANGES=1"

if not defined HAS_CHANGES goto :no_changes

set "MSG="
set /p "MSG=Commit mesaji (bos birakip Enter = otomatik): "
if defined MSG set "MSG=!MSG:"=!"
if "!MSG!"=="" (
    set "NOW_TIME=!TIME:~0,5!"
    set "NOW_TIME=!NOW_TIME: =0!"
    set "MSG=Guncelleme !DATE! !NOW_TIME!"
)

echo.
echo Dosyalar ekleniyor (git add .)...
git add .
if errorlevel 1 (
    echo.
    echo HATA: git add sirasinda bir sorun olustu.
    goto :end_error
)

echo Commit olusturuluyor: "!MSG!"
git commit -m "!MSG!"
if errorlevel 1 (
    echo.
    echo HATA: git commit basarisiz oldu.
    goto :end_error
)
goto :do_push

:no_changes
echo Yeni dosya degisikligi yok, bekleyen commitler kontrol ediliyor...

:do_push
echo.
echo GitHub'a gonderiliyor...
git rev-parse --abbrev-ref --symbolic-full-name @{u} >nul 2>&1
if errorlevel 1 (
    echo Upstream dal ayarli degil, origin HEAD olarak gonderiliyor...
    git push -u origin HEAD
) else (
    git push
)
if errorlevel 1 (
    echo.
    echo HATA: GitHub'a gonderim basarisiz oldu. Yukaridaki git hatasini kontrol edin.
    goto :end_error
)

echo.
echo ============================================================
echo BASARILI! GitHub'a gonderildi (GitHub Pages ~1 dk icinde guncellenir).
echo ============================================================
echo.
pause
endlocal
exit /b 0

:end_error
echo.
pause
endlocal
exit /b 1
