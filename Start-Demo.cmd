@echo off
setlocal
pushd "%~dp0frontend" || exit /b 1
echo Starting the synthetic pilot. Keep this terminal open.
call npm.cmd run demo
set "DEMO_STATUS=%ERRORLEVEL%"
popd
if not "%DEMO_STATUS%"=="0" pause
exit /b %DEMO_STATUS%
