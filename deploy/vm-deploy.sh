#!/usr/bin/env bash
set -e

export PATH="/usr/local/bin:/usr/bin:/bin:$PATH"
export HOME="/home/bhask"

echo "=== [Solo Barter] Deploying on solosaas-vm ==="

APP_DIR="/var/www/solosaas"
REPO_DIR="/home/bhask/solobarter-repo"

if [ ! -d "$REPO_DIR" ]; then
  git clone -b solobranch https://github.com/bhaskarsriramp/solobarter.git "$REPO_DIR"
else
  cd "$REPO_DIR"
  git fetch origin solobranch
  git reset --hard origin/solobranch
fi

echo "Building web frontend..."
cd "$REPO_DIR/web"
npm install
npm run build

echo "Updating production directories..."
sudo mkdir -p "$APP_DIR/web/dist" "$APP_DIR/backend"
sudo cp -r "$REPO_DIR/web/dist/"* "$APP_DIR/web/dist/"
sudo cp -r "$REPO_DIR/backend/"* "$APP_DIR/backend/"
sudo cp /home/bhask/.env.solosaas "$APP_DIR/backend/.env"
sudo chown -R bhask:bhask "$APP_DIR"

echo "Updating backend dependencies..."
cd "$APP_DIR/backend"
npm install --omit=dev

echo "Restarting PM2 and Nginx..."
pm2 restart solosaas-api || pm2 start "$APP_DIR/backend/server.js" --name solosaas-api
pm2 restart solosaas-worker || pm2 start "$APP_DIR/backend/worker.js" --name solosaas-worker
sudo systemctl reload nginx

echo "=== [Solo Barter] Deploy complete and live on https://solosaas.co ==="
