# PlutoLabs Shop

An e-commerce storefront built with Nuxt 4, Vue 3, Drizzle ORM, and SQLite (`better-sqlite3`), featuring 3D product viewing (Three.js) and Packeta shipping integration.

## Requirements

- **Node.js 22** (`>=22.0.0 <23.0.0`) and npm
- Build tools for compiling `better-sqlite3` if a prebuilt binary isn't available:
  - Windows: Visual Studio Build Tools (Desktop development with C++)
  - macOS: Xcode Command Line Tools (`xcode-select --install`)
  - Linux: `python3`, `make`, `g++`

## Getting started (development)

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Create a `.env` file from the example and fill in local values (at minimum set a random `SESSION_SECRET`):

   ```bash
   cp .env.example .env
   ```

   The database defaults to `.data/plutolabs.sqlite` (`DATABASE_PATH`). Checkout is disabled by default (`CHECKOUT_ENABLED=false`).

3. Run database migrations and seed the initial catalog:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

4. Start the dev server (usually at `http://localhost:3000`):

   ```bash
   npm run dev
   ```

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Nuxt development server |
| `npm run build` | Build the production Nitro server (`.output/`) |
| `npm run preview` | Preview a production build locally |
| `npm run generate` | Generate a static build using `nuxt.preview.config.ts` |
| `npm run db:migrate` | Apply SQL migrations from `drizzle/` |
| `npm run db:seed` | Seed the product catalog into the database |

## Production

Build and start the Node server (remember to run migrations against the production `DATABASE_PATH`):

```bash
npm run build
node .output/server/index.mjs
```

## Docker

```bash
docker build -t plutolabs-shop .
docker run -p 3000:3000 --env-file .env \
  -v plutolabs-data:/var/lib/plutolabs \
  plutolabs-shop
```

The container listens on port `3000`, stores SQLite data and artifacts under `/var/lib/plutolabs`, and exposes a health check at `/api/health`.
