# Multi-Stage Build für Cluedo

# ====================
# Build Stage
# ====================
FROM node:lts-alpine AS build

WORKDIR /app

# COPY package Files
COPY package.json package-lock.json ./

# Install Dependencies
RUN npm ci

# COPY Source Code
COPY . .

# Build Application
RUN npm run build

# ====================
# Runtime Stage (nginx für statische Dateien)
# ====================
FROM nginx:alpine

# Copy built assets aus Build Stage
COPY --from=build /app/dist /usr/share/nginx/html

# Copy nginx config (optional)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Healthcheck
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost/ || exit 1

# Non-Root User
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Expose Port
EXPOSE 80

# Label für Multi-Arch
LABEL org.opencontainers.image.source=https://github.com/jbkunama1/hAI.SharkGames_Cluedo
LABEL org.opencontainers.image.version=1.0.0
