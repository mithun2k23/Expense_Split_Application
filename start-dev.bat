@echo off
REM Starts backend (http://localhost:8000) and frontend (http://localhost:5173) in two windows.
cd /d %~dp0
if not exist backend\.venv ( python -m venv backend\.venv && backend\.venv\Scripts\pip install -r backend\requirements-dev.txt )
if not exist frontend\node_modules ( pushd frontend && call npm install && popd )
start "TripSplit API" cmd /k "cd backend && .venv\Scripts\python -m uvicorn app.main:app --reload --port 8000"
start "TripSplit Web" cmd /k "cd frontend && npm run dev"
echo Open http://localhost:5173
