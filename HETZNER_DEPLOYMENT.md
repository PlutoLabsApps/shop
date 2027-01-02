# Deploying to Hetzner (GitHub Actions + Docker, port 3030)

## What is already configured in this repository

- `Dockerfile` builds the Nuxt 4 Node server and runs it as the non-root `node` user. It listens on port **3030** inside the container and exposes `/api/health`.
- `docker-entrypoint.sh` runs database migrations on every start and seeds the product catalog automatically **only when the `variants` table is empty** (it does not overwrite existing catalog data on later restarts). Set `SEED_ON_START=false` to disable automatic seeding.
- `.github/workflows/deploy-hetzner.yml`:
  1. Builds the Docker image on GitHub-hosted runners and pushes it to GitHub Container Registry (`ghcr.io/<owner>/<repo>:<commit-sha>` and `:latest`).
  2. Uploads the `.env` content from the GitHub secret `APP_ENV` to the server at `~/plutolabs-shop/.env` (permissions `0600`).
  3. Connects to Hetzner over SSH, pulls the image, runs migrations once more, and starts a container named `plutolabs-shop` with `-p 3030:3030` and a persistent Docker volume `plutolabs-data` mounted at `/var/lib/plutolabs`.
  4. Waits for `/api/health` to pass. If the new container fails, it restarts the previous container automatically.
- The existing `.github/workflows/deploy.yml` still publishes the static preview to **GitHub Pages** and is independent of this server deployment.

The workflow builds for `linux/amd64` (standard Hetzner x86 cloud servers). If you ordered an ARM64 server (for example a CAX line), change `platforms: linux/amd64` in `.github/workflows/deploy-hetzner.yml` to `linux/arm64`.

## Steps you still need to do

### 1. Create and prepare the Hetzner server

1. In the Hetzner Cloud console, create a server running **Ubuntu 24.04 LTS** (x86_64). Pick a size with at least 2 GB RAM and enough disk for Docker images and SQLite backups.
2. If you use a domain name, add an `A` record (and `AAAA` for IPv6) pointing to the server IP.
3. SSH into the server as root and install Docker plus create a non-root deploy user:

   ```bash
   curl -fsSL https://get.docker.com | sh

   adduser deploy
   usermod -aG docker deploy
   ```

4. Test Docker as the `deploy` user (log out and back in so the `docker` group membership applies):

   ```bash
   ssh deploy@SERVER_IP
   docker run --rm hello-world
   ```

   Note: membership in the `docker` group grants root-equivalent privileges on the host.

### 2. Set up an SSH key for GitHub Actions

Generate a dedicated key pair on your own computer (leave the passphrase empty so Actions can use it non-interactively):

```bash
ssh-keygen -t ed25519 -C "github-actions-hetzner" -f hetzner_deploy -N ""
```

Add the **public** key to the deploy user on the server (run on your computer):

```bash
ssh-copy-id -i hetzner_deploy.pub deploy@SERVER_IP
```

If `ssh-copy-id` is unavailable (for example on Windows without it), append the contents of `hetzner_deploy.pub` to `/home/deploy/.ssh/authorized_keys` on the server. The directory `.ssh` must be `0700` and `authorized_keys` must be `0600`, owned by `deploy`.

Keep the **private** key (`hetzner_deploy`) ready — it goes into the GitHub secret `HETZNER_SSH_KEY` below. Delete it from your computer once it is stored in GitHub Secrets if you do not need a local copy.

### 3. Allow the server to pull from GitHub Container Registry

The `shop` GHCR package is **public**, so the server pulls it anonymously (the deploy workflow runs `docker logout ghcr.io` before pulling to clear stale credentials). If you switch the package back to private, the server must be logged in to GHCR before deployment.

1. In GitHub, create a **classic personal access token** (Settings → Developer settings → Personal access tokens → Tokens (classic)) with the `read:packages` scope. If your organization enforces SSO, click **Configure SSO** and authorize the token for the `PlutoLabsApps` organization.
2. On the Hetzner server, as the **`deploy` user** (the same user as `HETZNER_USER`), run:

   ```bash
   docker login ghcr.io
   ```

   Enter your GitHub username and paste the token as the password when prompted. Docker saves the credentials in `~/.docker/config.json`, so later deployments reuse them.

   Alternatively, after the package exists you can make the GHCR package public (package settings → Change visibility) to avoid needing a login on the server.

### 4. Prepare the production `.env` content

Copy `.env.example` as a starting point and fill in production values. Put this entire file into the GitHub secret **`APP_ENV`** in step 5 — do not commit `.env` to git.

Important production settings:

```dotenv
APP_ENV=production
APP_ORIGIN=http://SERVER_IP:3030
NUXT_PUBLIC_SITE_URL=http://SERVER_IP:3030
NUXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com

# Must stay on the persistent volume mounted by the workflow:
DATABASE_PATH=/var/lib/plutolabs/database/shop.sqlite
STORAGE_PATH=/var/lib/plutolabs/artifacts

# Generate with: openssl rand -hex 32 (at least 32 characters)
SESSION_SECRET=replace-with-a-long-random-secret
ADMIN_EMAILS=you@example.com
```

Check these details carefully:

- **Paths:** Keep `DATABASE_PATH` and `STORAGE_PATH` under `/var/lib/plutolabs`. The example values from local development (`.data/plutolabs.sqlite`, `.data/private`) point outside the mounted volume and would lose data whenever a new container replaces the old one.
- **Port:** The workflow and container enforce `PORT=3030` and `HOST=0.0.0.0` (any `PORT` value in `.env` is overridden).
- **Seller / company fields:** Fill in `COMPANY_LEGAL_NAME`, `COMPANY_ID`, `COMPANY_ADDRESS`, `COMPANY_EMAIL`, and `COMPANY_VAT_ID` as appropriate. Prerendered legal pages are generated during `docker build` without your `.env`, so review `/terms` and `/privacy-policy` after deploying if you rely on overridden public seller values.
- **Legal versions:** Leave `TERMS_VERSION` and `PRIVACY_VERSION` unset (to use app defaults) or keep them equal to the values in `shared/content/legalVersions.ts` (currently `2026-12-30.1`). Startup fails on a mismatch.
- **Checkout:** Keep `CHECKOUT_ENABLED=false` until SMTP, Packeta credentials, payment instructions, and an HTTPS `APP_ORIGIN` are configured. `requireCheckoutConfig()` validates all of them at startup when checkout is enabled (`APP_ORIGIN` must be `https://...` unless running on localhost).
- **Background worker:** `WORKER_ENABLED=false` by default. Set `WORKER_ENABLED=true` in `APP_ENV` if you want this container to run background jobs and Packeta schedules.

### 5. Add the GitHub secrets

In GitHub, open **Settings → Secrets and variables → Actions → New repository secret** (or create an environment named `production` and add them as environment secrets — the deploy job uses `environment: production`).

| Secret name | Required | Value |
| --- | --- | --- |
| `HETZNER_HOST` | Yes | Server IP address or hostname (no `http://`, no port suffix) |
| `HETZNER_USER` | Yes | SSH user on the server, e.g. `deploy` |
| `HETZNER_SSH_KEY` | Yes | Full private SSH key, including `-----BEGIN ... PRIVATE KEY-----` and `-----END ... PRIVATE KEY-----` lines |
| `APP_ENV` | Yes | The complete contents of your production `.env` file (multi-line paste is supported) |
| `HETZNER_SSH_PORT` | No | Custom SSH port; defaults to `22` if omitted |

`GITHUB_TOKEN` is provided automatically by GitHub Actions; the workflow grants it `packages: write` to push to GHCR. You do not need to create a secret for it.

Optional CLI setup (after running `gh auth login`):

```bash
gh secret set HETZNER_HOST --body "SERVER_IP"
gh secret set HETZNER_USER --body "deploy"
gh secret set HETZNER_SSH_KEY < hetzner_deploy
gh secret set APP_ENV < /path/to/production/.env
```

### 6. Open port 3030 and (recommended) set up HTTPS

For direct access on port 3030, open TCP port `3030` in any firewall you use:

- Hetzner Cloud **Firewall** attached to the server (if enabled), and/or
- UFW on the server itself:

  ```bash
  sudo ufw allow 3030/tcp
  sudo ufw status
  ```

After deployment you can verify `http://SERVER_IP:3030/api/health`.

For production traffic and checkout, putting a reverse proxy with TLS in front of port 3030 is recommended. Example using Caddy on the same host (`/etc/caddy/Caddyfile`):

```caddyfile
shop.example.com {
    reverse_proxy 127.0.0.1:3030
}
```

Then allow ports `80` and `443` in the firewall, reload Caddy, and update `APP_ENV` so that:

```dotenv
APP_ORIGIN=https://shop.example.com
NUXT_PUBLIC_SITE_URL=https://shop.example.com
```

If you use Google sign-in for admin users, also add `https://shop.example.com` to **Authorized JavaScript origins** in Google Cloud Console and set `ADMIN_EMAILS`.

### 7. Run the first deployment

1. Make sure the workflow file is pushed to GitHub on the `main` branch.
2. Deploy by pushing to `main`, or manually via **Actions → Deploy to Hetzner → Run workflow**.
3. Watch both jobs (`build-and-push` and `deploy`) in the GitHub Actions tab.

After a successful run, verify on the server:

```bash
docker ps --filter name=plutolabs-shop
docker inspect --format '{{.State.Health.Status}}' plutolabs-shop
curl http://127.0.0.1:3030/api/health
docker logs -f --tail 100 plutolabs-shop
```

## Ongoing operations and troubleshooting

- **Updating `.env`:** Edit the `APP_ENV` GitHub secret, then re-run the `Deploy to Hetzner` workflow (re-running only the failed job won't rebuild, but re-running the whole workflow will re-upload `.env` and restart the container). You can also edit `~/plutolabs-shop/.env` directly on the server, but the next workflow run overwrites it from `APP_ENV`.
- **Persistent data:** SQLite databases and generated artifacts (invoices, Packeta labels, etc.) live in the Docker named volume `plutolabs-data` (`/var/lib/plutolabs` inside the container). Removing/recreating the container does **not** delete them. Set up regular backups of this volume.
- **Manual rollback:** Every image is tagged with its commit SHA on GHCR. To roll back manually on the server:

  ```bash
  IMAGE="ghcr.io/plutolabsapps/shop:COMMIT_SHA"
  docker pull "$IMAGE"
  docker rm -f plutolabs-shop
  docker run -d --name plutolabs-shop --restart unless-stopped \
    --env-file "$HOME/plutolabs-shop/.env" \
    -e HOST=0.0.0.0 -e PORT=3030 -p 3030:3030 \
    -v plutolabs-data:/var/lib/plutolabs "$IMAGE"
  ```

- **Common failure causes:**
  - `permission_denied` or `denied: installation not allowed to Create organization package` when pushing to GHCR in GitHub Actions: in the repository (or organization) go to **Settings → Actions → General → Workflow permissions** and ensure workflows are allowed to write, and check package creation permissions under the organization’s Packages settings. `GITHUB_TOKEN` needs `packages: write`.
  - `denied` or `unauthorized` during `docker pull` on Hetzner: stale `ghcr.io` credentials in `/root/.docker/config.json` (GHCR rejects expired tokens even for public packages — the workflow runs `docker logout ghcr.io` to avoid this), or if the package was made private again: `docker login ghcr.io` was run as the wrong user or the token lacks `read:packages` / SSO authorization.
  - `Permission denied (publickey)`: `HETZNER_SSH_KEY` has extra formatting or its public key is missing from `/home/deploy/.ssh/authorized_keys`. The key file must be an OpenSSH private key.
  - Container exits on startup: check `docker logs plutolabs-shop`. Usually a required checkout setting is missing (`CHECKOUT_ENABLED=true`), a legal version mismatch, or invalid JSON in `SHIPPING_RATES_JSON` / `PACKETA_*_JSON`.
- **GitHub Pages:** `.github/workflows/deploy.yml` continues to deploy the static preview to GitHub Pages on pushes to `main`. If you only want the Hetzner deployment, disable or delete that workflow (and adjust its Pages settings accordingly).

## Testing Docker locally (optional)

Docker cannot be tested with a relative `.data` path against the volume, so override paths explicitly for local runs too:

```bash
docker build -t plutolabs-shop .
docker run --rm -p 3030:3030 --env-file .env \
  -e PORT=3030 \
  -e DATABASE_PATH=/var/lib/plutolabs/database/shop.sqlite \
  -e STORAGE_PATH=/var/lib/plutolabs/artifacts \
  -v plutolabs-data-local:/var/lib/plutolabs \
  plutolabs-shop
```
