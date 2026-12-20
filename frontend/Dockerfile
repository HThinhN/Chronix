FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts tsconfig*.json ./
COPY public/ public/
COPY src/ src/

# Build a DEV client by default. Production builds must be requested explicitly.
ARG CHRONIX_MODE=development
ARG CHRONIX_API_ROUTING=direct
RUN case "$CHRONIX_MODE" in development|production|e2e) ;; *) echo "Invalid CHRONIX_MODE" >&2; exit 1 ;; esac \
    && case "$CHRONIX_API_ROUTING" in direct|same-origin) ;; *) echo "Invalid CHRONIX_API_ROUTING" >&2; exit 1 ;; esac \
    && VITE_CHRONIX_SAME_ORIGIN=$(test "$CHRONIX_API_ROUTING" = same-origin && echo true || echo false) npm run build -- --mode "$CHRONIX_MODE"

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY --from=build /app/dist/ /usr/share/nginx/html/
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
ENV CHRONIX_BACKEND_PORT=8082 CHRONIX_ENVIRONMENT=dev NGINX_ENVSUBST_FILTER=^CHRONIX_
EXPOSE 8080
