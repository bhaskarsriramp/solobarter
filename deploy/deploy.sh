#!/usr/bin/env bash
set -e

echo "=== Deploying Solo Barter to solosaas-vm ==="

APP_DIR="/var/www/solosaas"
sudo mkdir -p "$APP_DIR/backend"
sudo mkdir -p "$APP_DIR/web/dist"
sudo chown -R $USER:$USER "$APP_DIR"

# Copy backend files
cp -r /tmp/deploy-backend/* "$APP_DIR/backend/"
cp /tmp/deploy-backend/.env "$APP_DIR/backend/.env" 2>/dev/null || true

# Copy frontend dist
rm -rf "$APP_DIR/web/dist/*"
cp -r /tmp/deploy-dist/* "$APP_DIR/web/dist/"

# Install backend dependencies
cd "$APP_DIR/backend"
npm install --omit=dev

# Start or reload PM2 processes
pm2 restart solosaas-api 2>/dev/null || pm2 start server.js --name solosaas-api
pm2 restart solosaas-worker 2>/dev/null || pm2 start worker.js --name solosaas-worker
pm2 save

echo "=== Deployment successful! ==="
