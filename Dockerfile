FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim AS production
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3000 \
  DATABASE_PATH=/var/lib/plutolabs/database/shop.sqlite \
  STORAGE_PATH=/var/lib/plutolabs/artifacts \
  WORKER_ENABLED=false
WORKDIR /app
RUN mkdir -p /var/lib/plutolabs/database /var/lib/plutolabs/artifacts \
  && chown -R node:node /var/lib/plutolabs
COPY --from=build --chown=node:node /app/.output ./.output
USER node
VOLUME ["/var/lib/plutolabs"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"
CMD ["node", ".output/server/index.mjs"]
