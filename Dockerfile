# Multi-Stage Build für Cluedo

# ====================
# Build Stage
# ====================
FROM node:lts-alpine AS build

WORKDIR /app

# COPY package Files
COPY package.json package-lock.json ./

# Install Dependencies (Electron-Binary wird im Container nicht gebraucht)
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1
RUN npm ci

# COPY Source Code
COPY . .

# Build Application
RUN npm run build

# ====================
# Runtime Stage (nginx für statische Dateien)
# ====================
FROM nginxinc/nginx-unprivileged:alpine

# Copy built assets aus Build Stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy nginx config (optional)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/ || exit 1

# Läuft bereits als Nicht-Root-User (uid 101) auf Port 8080

# Expose Port
EXPOSE 8080

# Label für Multi-Arch
LABEL org.opencontainers.image.source=https://github.com/jbkunama1/hAI.SharkGames_Cluedo
LABEL org.opencontainers.image.version=1.0.0
