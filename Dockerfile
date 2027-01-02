FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build \
  && ./node_modules/.bin/esbuild server/database/migrate.ts \
    --bundle --platform=node --format=esm --external:better-sqlite3 \
    --outfile=.docker-tools/server/database/migrate.mjs \
  && ./node_modules/.bin/esbuild server/database/seed.ts \
    --bundle --platform=node --format=esm --external:better-sqlite3 \
    --outfile=.docker-tools/server/database/seed.mjs

FROM node:22-bookworm-slim AS production
ENV NODE_ENV=production \
  HOST=0.0.0.0 \
  PORT=3030 \
  DATABASE_PATH=/var/lib/plutolabs/database/shop.sqlite \
  STORAGE_PATH=/var/lib/plutolabs/artifacts \
  WORKER_ENABLED=false \
  SEED_ON_START=true
WORKDIR /app
RUN mkdir -p /var/lib/plutolabs/database /var/lib/plutolabs/artifacts \
  && chown -R node:node /var/lib/plutolabs \
  && chown node:node /app
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/.docker-tools/server/database/migrate.mjs /app/.docker-tools/server/database/seed.mjs ./server/database/
COPY --chown=node:node drizzle ./drizzle
RUN ln -s /app/.output/server/node_modules /app/node_modules
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
  && chmod 755 /usr/local/bin/docker-entrypoint.sh
USER node
VOLUME ["/var/lib/plutolabs"]
EXPOSE 3030
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3030) + '/api/health').then(r => { if (!r.ok) process.exit(1) }).catch(() => process.exit(1))"
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", ".output/server/index.mjs"]
