@echo off
setlocal
cd /d "%~dp0"
set "NODE_EXE=node"
if exist "%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe" set "NODE_EXE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%NODE_EXE%" "apps\web\chatgpt\pilot-review.mjs" --open
if errorlevel 1 pause
