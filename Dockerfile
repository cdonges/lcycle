# The web version on nginx, port 8080, not running as root.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY web web
COPY www www
RUN npm run build:web

FROM nginxinc/nginx-unprivileged:1-alpine
COPY --from=build /app/dist/web/index.html /usr/share/nginx/html/index.html
