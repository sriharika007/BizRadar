@echo off
rem Starts BizRadar on this computer. Needs Python 3.10 or newer and the internet.
cd /d "%~dp0"
if "%PORT%"=="" set PORT=8000
if not exist .venv\Scripts\python.exe (
  echo Getting ready. This happens only the first time.
  python -m venv .venv
)
if not exist .venv\Scripts\python.exe goto nopython
.venv\Scripts\python -m pip install -q --disable-pip-version-check -r backend\requirements.txt
if errorlevel 1 goto nonet
echo.
echo BizRadar opens at http://localhost:%PORT%
echo Keep this window open. Close it to stop BizRadar.
echo.
start "" /min cmd /c "timeout /t 5 >nul & start http://localhost:%PORT%"
.venv\Scripts\python -m uvicorn backend.main:app --port %PORT%
pause
exit /b
:nopython
echo Python is missing. Install it from python.org, tick "Add python.exe to PATH", then try again.
pause
exit /b 1
:nonet
echo Some parts could not be downloaded. Check the internet, then try again.
pause
exit /b 1
