# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS frontend-builder
WORKDIR /app

COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN npm ci --prefix frontend

COPY frontend ./frontend
RUN npm --prefix frontend run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=8787 \
    DEMO_MODE=true \
    DATA_MODE=mock \
    WEATHER_MODE=mock \
    MANDI_MODE=mock \
    KISAN_DB_PATH=/app/backend/runtime/kisan-saathi.db

WORKDIR /app

COPY package.json ./package.json
COPY backend ./backend
COPY data ./data
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

RUN mkdir -p /app/backend/runtime \
    && chown -R node:node /app

USER node
EXPOSE 8787

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8787/api/health').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]

CMD ["node", "backend/server.js"]
