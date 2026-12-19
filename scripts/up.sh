#!/bin/sh
set -eu
cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker не найден." >&2
  exit 1
fi

docker compose -f compose.yaml -f compose.container.yaml build api
docker compose -f compose.yaml -f compose.container.yaml up -d --no-build

echo "Qamelot: http://localhost:5173"
