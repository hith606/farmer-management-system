#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="${1:-./backups}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
TARGET_FILE="$BACKUP_DIR/farmers_${TIMESTAMP}.json"

mkdir -p "$BACKUP_DIR"

if docker ps --format '{{.Names}}' | grep -q '^agritrack-farmer-app$'; then
  docker cp agritrack-farmer-app:/app/data/farmers.json "$TARGET_FILE"
  echo "Backed up container data to $TARGET_FILE"
elif [ -f "./data/farmers.json" ]; then
  cp "./data/farmers.json" "$TARGET_FILE"
  echo "Backed up local data to $TARGET_FILE"
else
  echo "No farmer data found to back up."
  exit 1
fi
