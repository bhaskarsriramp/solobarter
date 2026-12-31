#!/usr/bin/env bash
# Run on the existing Discovery VM with its existing nginx, systemd and secrets.
set -euo pipefail
sha=${1:?Expected Git commit}
[[ "$(git branch --show-current)" == discovery-production && "$(git rev-parse HEAD)" == "$sha" ]]
mkdir -p "$HOME/solo-releases"
release=$(mktemp -d "$HOME/solo-releases/$sha.XXXXXX")
git archive "$sha" backend web | tar -x -C "$release"
cd "$release"
npm ci --prefix web --include=dev --ignore-scripts --no-audit --no-fund
npm --prefix web run build -- --mode launch
rm -rf -- "$release/web/node_modules"
npm ci --prefix backend --omit=dev --ignore-scripts --no-audit --no-fund
node --check backend/discovery.js
node --test backend/discoveryDeploy.test.js
test -s web/dist/index.html
printf '%s\n' "$sha" > REVISION

site=/var/www/solo
previous=$(systemctl show solo -p WorkingDirectory --value)
cp "$site/index.html" previous-index.html
set_backend() {
  sudo mkdir -p /etc/systemd/system/solo.service.d
  printf '[Service]\nWorkingDirectory=%s\n' "$1" | sudo tee /etc/systemd/system/solo.service.d/release.conf >/dev/null
  sudo systemctl daemon-reload
  sudo systemctl restart solo
}
rollback() {
  trap - ERR
  set +e
  sudo cp previous-index.html "$site/index.html"
  set_backend "$previous"
  exit 1
}
trap rollback ERR
set_backend "$release/backend"
curl --retry 12 --retry-delay 2 --retry-connrefused -fsS http://127.0.0.1:5017/api/health | grep -Fq "$sha"
# Retain assets for browsers that still have the previous page open.
for asset in web/dist/*; do
  if [[ "$asset" != web/dist/index.html ]]; then sudo cp -r "$asset" "$site/"; fi
done
sudo install -m 644 web/dist/index.html "$site/index.next"
sudo mv "$site/index.next" "$site/index.html"
sudo install -m 644 REVISION "$site/revision.txt"
trap - ERR
echo "Activated $sha"
