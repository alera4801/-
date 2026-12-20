@echo off
cd /d "%~dp0"
node -e "if(typeof require('node:crypto').argon2!='function')process.exit(1)"
if errorlevel 1 (
 echo Install current Node.js 24 LTS from nodejs.org and try again.
 pause
 exit /b 1
)
if exist data\invite.html del data\invite.html
node server.mjs invite
if errorlevel 1 (
 pause
 exit /b 1
)
if exist data\invite.html (start "" "data\invite.html") else (start "" "http://127.0.0.1:8787/")
node server.mjs
pause
