@echo off
setlocal EnableExtensions
title Volna 0.12
set "src=%~dp0"
cd /d "%~dp0..\..\..\Server" || goto fail
if not exist "..\Backups\." goto fail
if not exist .env goto fail
if not exist compose.yaml goto fail
if not exist "%src%public\rooms.js" goto fail
if /I "%src%"=="%cd%\" goto same
docker compose exec -T db pg_isready -U volna -d volna || goto fail
set "bak=..\Backups\before-012-%RANDOM%-%RANDOM%"
mkdir "%bak%\public" || goto fail
echo Saving database and application to %bak%
docker compose exec -T db pg_dump -U volna -d volna -Fc > "%bak%\volna.dump" || goto fail
docker compose exec -T db pg_restore --list < "%bak%\volna.dump" >NUL || goto fail
copy /y Dockerfile "%bak%\Dockerfile" >NUL || goto fail
copy /y server.mjs "%bak%\" >NUL || goto fail
copy /y public\* "%bak%\public\" >NUL || goto fail
copy /y "%src%Dockerfile" Dockerfile >NUL || goto restore
copy /y "%src%server.mjs" . >NUL || goto restore
copy /y "%src%public\*" public\ >NUL || goto restore
docker compose up -d --build --no-deps --wait app || goto restore
docker compose exec -T app node server.mjs status || goto restore
docker compose exec -T app node -e "require('http').get({host:'127.0.0.1',port:3000,path:'/rooms.html',headers:{host:new URL(process.env.ORIGIN).host}},r=>process.exit(r.statusCode===200?0:1))" || goto restore
docker compose exec -T app node -e "require('ws'); if(!require('fs').readFileSync('public/rooms.js','utf8').includes('new WebSocket'))process.exit(1)" || goto restore
docker compose restart proxy || goto fail
echo Volna 0.12 ready. Reopen the app.
pause
exit /b 0
:restore
echo Restoring the previous application...
copy /y "%bak%\Dockerfile" Dockerfile >NUL
copy /y "%bak%\server.mjs" . >NUL
copy /y "%bak%\public\*" public\ >NUL
docker compose up -d --build --no-deps --wait app
docker compose restart proxy
goto fail
:same
echo Extract the update into a separate folder.
:fail
echo Update incomplete. Keep the backup. Do not delete Docker volumes.
pause
exit /b 1

