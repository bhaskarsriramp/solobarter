#!/usr/bin/env bash
# Solo Barter deploy on solosaas-vm.
#
# GitHub Actions (push to solobranch) runs ~/deploy.sh over SSH. ~/deploy.sh
# fetches the branch and runs THIS file from the branch head, so changes to the
# deploy steps ship with the code.
#
# Settings and secrets are NOT in the repo. They live as `export NAME="value"`
# lines in ~/.bashrc (see deploy/DEPLOY.md), the same way the Clipo VM works.
# Edit ~/.bashrc, then redeploy (or run this file) to apply them.
set -euo pipefail

export HOME="/home/bhask"
export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"

APP_DIR="/var/www/solosaas"
REPO_DIR="$HOME/solobarter-repo"
BRANCH="solobranch"

echo "=== [Solo Barter] deploy $(date -u +%FT%TZ) ==="

# 1. Load settings from ~/.bashrc (its non-interactive guard needs -i).
source <(bash -ic 'export -p' 2>/dev/null)
missing=0
for v in MONGO_URI JWT_SECRET CODE_VAULT_KEY; do
  if [ -z "${!v:-}" ]; then echo "!! $v is not set in ~/.bashrc"; missing=1; fi
done
[ "$missing" = 0 ] || { echo "Deploy stopped: add the missing settings (deploy/DEPLOY.md)."; exit 1; }
export NODE_ENV="${NODE_ENV:-production}"
PORT="${PORT:-5000}"

# 2. Code at the branch head.
if [ ! -d "$REPO_DIR/.git" ]; then
  git clone -b "$BRANCH" git@github-solobarter:bhaskarsriramp/solobarter.git "$REPO_DIR"
fi
cd "$REPO_DIR"
git fetch --quiet origin "$BRANCH"
git reset --quiet --hard "origin/$BRANCH"
echo "Commit: $(git log -1 --format='%h %s')"

# 3. Frontend build. NODE_ENV=production (from above) makes npm skip
# devDependencies, and vite is one, so include them explicitly here.
cd "$REPO_DIR/web"
npm ci --include=dev --no-audit --no-fund || npm install --include=dev --no-audit --no-fund
npm run build

# 4. Copy into place. Never carry a .env file onto the server.
sudo mkdir -p "$APP_DIR/web/dist" "$APP_DIR/backend"
sudo chown -R bhask:bhask "$APP_DIR"
rsync -a --delete "$REPO_DIR/web/dist/" "$APP_DIR/web/dist/"
rsync -a --delete --exclude node_modules --exclude ".env*" "$REPO_DIR/backend/" "$APP_DIR/backend/"
rm -f "$APP_DIR/backend/.env"

cd "$APP_DIR/backend"
npm ci --omit=dev --no-audit --no-fund 2>/dev/null || npm install --omit=dev --no-audit --no-fund

# 5. (Re)start with the settings loaded above.
pm2 restart solosaas-api --update-env 2>/dev/null || pm2 start server.js --name solosaas-api --cwd "$APP_DIR/backend"
pm2 restart solosaas-worker --update-env 2>/dev/null || pm2 start worker.js --name solosaas-worker --cwd "$APP_DIR/backend"
pm2 save

# 6. Wait for the API to answer, then reload nginx.
ok=0
for i in $(seq 1 20); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" | grep -q '"connected"'; then ok=1; break; fi
  sleep 1
done
if [ "$ok" != 1 ]; then
  echo "!! API did not become healthy. Last log lines:"
  pm2 logs solosaas-api --lines 30 --nostream || true
  exit 1
fi
# The site's nginx config ships with the code (deploy/nginx.conf). Install it only if it changed,
# keep the old one, and put it back if nginx rejects the new one.
# Backups live outside sites-enabled (nginx loads every file in there).
NGINX_SITE="/etc/nginx/sites-enabled/default"
NGINX_BAK_DIR="/etc/nginx/solosaas-backups"
if ! cmp -s "$REPO_DIR/deploy/nginx.conf" "$NGINX_SITE"; then
  sudo mkdir -p "$NGINX_BAK_DIR"
  BAK="$NGINX_BAK_DIR/default.$(date +%Y%m%d%H%M%S)"
  sudo cp "$NGINX_SITE" "$BAK"
  sudo cp "$REPO_DIR/deploy/nginx.conf" "$NGINX_SITE"
  if ! sudo nginx -t; then
    echo "!! New nginx config rejected; restoring the previous one."
    sudo cp "$BAK" "$NGINX_SITE"
  fi
fi
sudo nginx -t && sudo systemctl reload nginx

echo "=== [Solo Barter] live: $(curl -fsS http://127.0.0.1:$PORT/api/health) ==="
