#!/usr/bin/env bash
set -euo pipefail

echo "==> Starting Farmer Management System deployment..."

if docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD="docker-compose"
else
  echo "Error: Neither 'docker compose' nor 'docker-compose' was found."
  exit 1
fi

echo "==> Running build and unit tests..."
npm run build
npm test

echo "==> Building Docker images and starting containers..."
$COMPOSE_CMD up -d --build --remove-orphans

echo "==> Current container status:"
$COMPOSE_CMD ps

echo "==> Deployment complete. App available at http://localhost:8080"
