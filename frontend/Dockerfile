FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig*.json ./
COPY public/ public/
COPY src/ src/

# Build a DEV client by default. Production builds must be requested explicitly.
ARG CHRONIX_MODE=development
RUN case "$CHRONIX_MODE" in development|production|e2e) ;; *) echo "Invalid CHRONIX_MODE" >&2; exit 1 ;; esac \
    && npm run build -- --mode "$CHRONIX_MODE"

# This stage only serves static files. API routing is planned for Phase 6.3.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
