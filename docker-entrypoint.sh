#!/bin/sh
set -eu

node /app/server/database/migrate.mjs

if [ "${SEED_ON_START:-true}" = "true" ]; then
  VARIANT_COUNT="$(node -e "const Database = require('/app/.output/server/node_modules/better-sqlite3'); const db = new Database(process.env.DATABASE_PATH || '/var/lib/plutolabs/database/shop.sqlite'); console.log(db.prepare('SELECT COUNT(*) AS count FROM variants').get().count); db.close();")"
  if [ "$VARIANT_COUNT" = "0" ]; then
    node /app/server/database/seed.mjs
  fi
fi

exec "$@"
