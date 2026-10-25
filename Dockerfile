# Образ для облака: фронтенд и все микросервисы в одном контейнере
# (бесплатный хостинг даёт один веб-сервис, сервисы внутри по-прежнему отдельные процессы).

FROM node:22-bookworm-slim AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY web/ ./
RUN npm run build

FROM golang:1.25-alpine AS services
WORKDIR /src/services
COPY services/go.mod services/go.sum ./
RUN go mod download
COPY services/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/ ./cmd/users ./cmd/auth ./cmd/captcha ./cmd/gateway ./cmd/bot

FROM alpine:3.21
RUN apk add --no-cache bash ca-certificates tzdata
WORKDIR /app
COPY --from=services /out/ /app/bin/
COPY --from=web /src/web/dist /app/web/dist
COPY deploy/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh
ENV APP_ROOT=/app
EXPOSE 10000
CMD ["/app/entrypoint.sh"]
