#!/usr/bin/env bash
# KoGN - Institutional Cardiometabolic Risk Screening System
# Startup script for both Backend and Frontend

set -e

if nc -z 127.0.0.1 8000 >/dev/null 2>&1 || nc -z 127.0.0.1 5173 >/dev/null 2>&1; then
  if curl -fsS http://127.0.0.1:8000/ 2>/dev/null | grep -q 'KoGN Cardiometabolic' \
    && curl -fsS http://127.0.0.1:5173/ 2>/dev/null | grep -q 'KoGN |'; then
    echo "KoGN is already running at http://127.0.0.1:5173/ (API: http://127.0.0.1:8000/)."
    exit 0
  fi
  echo "Port 8000 or 5173 is already in use by another service. Stop it before starting KoGN." >&2
  exit 1
fi

# Cleanup only the services started by this script.
cleanup() {
  trap - SIGINT SIGTERM EXIT
  echo ""
  echo "Shutting down KoGN services..."
  [[ -n "${BACKEND_PID:-}" ]] && kill "$BACKEND_PID" 2>/dev/null || true
  [[ -n "${FRONTEND_PID:-}" ]] && kill "$FRONTEND_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup SIGINT SIGTERM EXIT

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ -f "$ROOT_DIR/venv/lib/libomp.dylib" ]]; then
  export DYLD_LIBRARY_PATH="$ROOT_DIR/venv/lib${DYLD_LIBRARY_PATH:+:$DYLD_LIBRARY_PATH}"
fi

if ! nc -z 127.0.0.1 27017 >/dev/null 2>&1; then
  echo "MongoDB is not running on 127.0.0.1:27017. Start it first, or use Docker Compose." >&2
  exit 1
fi

echo "=================================================="
echo " Starting KoGN Backend (FastAPI)..."
echo "=================================================="
"$ROOT_DIR/venv/bin/python" -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

BACKEND_READY=false
for _ in {1..30}; do
  if curl -fsS http://127.0.0.1:8000/ >/dev/null 2>&1; then
    BACKEND_READY=true
    break
  fi
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    break
  fi
  sleep 0.5
done
if [[ "$BACKEND_READY" != true ]]; then
  echo "KoGN API did not start. Check that MongoDB is running and inspect the error above." >&2
  exit 1
fi

echo "=================================================="
echo " Starting KoGN Frontend (Vite + React)..."
echo "=================================================="
cd "$ROOT_DIR/frontend"
npm run dev -- --host 127.0.0.1 --strictPort &
FRONTEND_PID=$!

echo ""
echo "KoGN Services are starting:"
echo " - Backend API:  http://127.0.0.1:8000 (Docs: http://127.0.0.1:8000/docs)"
echo " - Frontend App: http://127.0.0.1:5173"
echo "Press Ctrl+C to stop both."
echo ""

wait
