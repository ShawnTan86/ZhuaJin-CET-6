@echo off
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 goto trylauncher
python server.py
if errorlevel 1 pause
exit /b
:trylauncher
py -3 server.py
if errorlevel 1 pause
