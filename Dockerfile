FROM node:22-alpine

WORKDIR /app

# Copy package manifests and install dependencies (if any)
COPY package*.json ./
RUN npm install --omit=dev

# Copy application source, static frontend, and build script
COPY src ./src
COPY public ./public
COPY scripts/build.js ./scripts/build.js

# Build production artifacts into dist/
RUN npm run build

# Ensure persistent data directory exists
RUN mkdir -p /app/data

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_FILE=/app/data/farmers.json

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "dist/src/server.js"]
