@echo off
setlocal
cd /d "%~dp0"
where ghc >nul 2>&1 || goto noghc
set "PY=python"
python --version >nul 2>&1 || set "PY=py -3"
%PY% --version || goto fail
ghc -O2 src\Main.hs -o engine.exe || goto fail
engine.exe test || goto fail
echo Open http://127.0.0.1:8770 in Chrome or Edge. Press Ctrl+C here to stop.
%PY% server.py --open
if errorlevel 1 goto fail
exit /b 0
:noghc
echo GHC is missing from PATH. Install GHC and open a new terminal.
:fail
echo Startup failed. Check the message above.
pause
exit /b 1
