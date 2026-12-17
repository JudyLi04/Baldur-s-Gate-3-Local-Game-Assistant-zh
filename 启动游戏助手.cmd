@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 24 or newer from https://nodejs.org/ and reopen this file.
  pause
  exit /b 1
)
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)"
if errorlevel 1 (
  echo Please update Node.js to version 24 or newer.
  pause
  exit /b 1
)
node.exe "%~dp0server.mjs" --open
if errorlevel 1 pause
