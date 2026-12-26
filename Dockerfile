# syntax=docker/dockerfile:1

# ---------- build ----------
FROM node:24-alpine AS build
WORKDIR /app

RUN npm install -g pnpm@11.10.0

# Dependencias primero (caché de capas)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm exec ng build --configuration production

# ---------- runtime: Nginx sin privilegios ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS final

# Plantilla con envsubst: API_UPSTREAM se resuelve al iniciar el contenedor
ENV API_UPSTREAM=http://nomina-api:8080
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/nomina-web/browser /usr/share/nginx/html

EXPOSE 8080
