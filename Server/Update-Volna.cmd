@echo off
setlocal
if "%~1"=="" goto help
echo(%~1| findstr /r /x "[0-9][0-9]*\.[0-9][0-9]*" >nul || goto help
if not exist "%~dp0..\Versions\%~1\Adapted\Update-Volna.cmd" goto help
call "%~dp0..\Versions\%~1\Adapted\Update-Volna.cmd"
exit /b %errorlevel%
:help
echo Specify a verified version with an adapted installer. See Docs\INSTALLATION.md
exit /b 1
