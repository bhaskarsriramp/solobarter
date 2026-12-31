#!/usr/bin/env bash
set -euo pipefail
export GIT_TERMINAL_PROMPT=0
exec 9>"$HOME/solo-release.lock"
flock -w 600 9
mv /run/solo-deploy/pending /run/solo-deploy/current
read -r sha < /run/solo-deploy/current
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
cd "$HOME/solo-source"
branch=discovery-production
test "$(git remote get-url origin)" = https://github.com/bhaskarsriramp/solobarter.git
test "$(git branch --show-current)" = "$branch"
test -z "$(git status --porcelain)"
git pull --ff-only origin "$branch"
if [[ "$(git rev-parse HEAD)" != "$sha" ]]; then
  echo "Skipping superseded revision $sha"
  exit 0
fi
if grep -qx "$sha" /var/www/solo/revision.txt && curl -fsS http://127.0.0.1:5017/api/health | grep -Fq "$sha"; then
  echo "Already serving $sha"
  exit 0
fi
bash deploy/discovery-install.sh "$sha"
