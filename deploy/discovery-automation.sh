#!/usr/bin/env bash
# One-time VM setup. Run from the reviewed production checkout as bhask.
set -euo pipefail
test "$(id -un)" = bhask
test "$(git branch --show-current)" = discovery-production
test -z "$(git status --porcelain)"
sudo install -m 755 deploy/discovery-worker.sh /usr/local/bin/solo-deploy
echo 'd /run/solo-deploy 0700 bhask bhask -' | sudo tee /etc/tmpfiles.d/solo-deploy.conf >/dev/null
sudo systemd-tmpfiles --create /etc/tmpfiles.d/solo-deploy.conf
sudo tee /etc/systemd/system/solo-deploy.service >/dev/null <<'UNIT'
[Unit]
Description=Release the verified SoloSaaS Discovery commit
After=network-online.target
[Service]
Type=oneshot
User=bhask
Environment=HOME=/home/bhask
Environment=PATH=/usr/local/bin:/usr/bin:/bin
ExecStart=/usr/local/bin/solo-deploy
TimeoutStartSec=15min
UNIT
sudo tee /etc/systemd/system/solo-deploy.path >/dev/null <<'UNIT'
[Unit]
Description=Watch for verified SoloSaaS GitHub Actions requests
[Path]
PathExists=/run/solo-deploy/pending
[Install]
WantedBy=multi-user.target
UNIT
sudo systemctl daemon-reload
sudo systemctl enable --now solo-deploy.path
