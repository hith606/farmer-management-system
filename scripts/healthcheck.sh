#!/usr/bin/env bash
set -euo pipefail

URL="${1:-http://localhost:8080/api/health}"
MAX_RETRIES="${2:-15}"
SLEEP_SECONDS="${3:-2}"

echo "==> Checking health at $URL..."

for ((i=1; i<=MAX_RETRIES; i++)); do
  if curl -fsS "$URL" >/dev/null 2>&1; then
    echo "Health check PASSED on attempt $i!"
    curl -fsS "$URL"
    echo ""
    exit 0
  fi
  echo "Attempt $i/$MAX_RETRIES failed. Retrying in ${SLEEP_SECONDS}s..."
  sleep "$SLEEP_SECONDS"
done

echo "Health check FAILED after $MAX_RETRIES attempts."
exit 1
