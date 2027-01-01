#!/usr/bin/env bash
# Run on the Discovery VM: compression, browser caching, HTTP/2, product pages and redirects from old pages for solosaas.co.
# Safe to run again. If nginx rejects the result or the site stops answering, the old file comes back.
set -euo pipefail
conf=/etc/nginx/sites-available/solo
snippet=/etc/nginx/snippets/solosaas-speed.conf
work=$(mktemp -d)
sudo cp "$conf" "$work/solo"
[[ ! -f $snippet ]] || sudo cp "$snippet" "$work/snippet"
restore() {
  trap - ERR
  sudo cp "$work/solo" "$conf"
  if [[ -f $work/snippet ]]; then sudo cp "$work/snippet" "$snippet"; else sudo rm -f "$snippet"; fi
  sudo nginx -t && sudo systemctl reload nginx
  echo "Nothing changed: the old settings are back." >&2
  exit 1
}
trap restore ERR

sudo tee "$snippet" >/dev/null <<'CONF'
# Written by deploy/discovery-nginx-speed.sh
gzip_vary on;
gzip_comp_level 6;
gzip_min_length 512;
gzip_types text/css text/plain text/xml application/javascript application/json application/xml application/manifest+json image/svg+xml;
# File names here change with their content, so browsers can keep them for a year.
location ^~ /assets/ { expires 1y; try_files $uri =404; }
location ^~ /fonts/ { expires 1y; try_files $uri =404; }
location ~* ^/[^/]+\.(?:svg|png|webp|jpg|ico|webmanifest)$ { expires 7d; try_files $uri =404; }
# Pictures in conversations. The app allows 10 MB each, so this must be a little more.
location = /api/discovery/messages/image {
  limit_req zone=logos burst=80 nodelay;
  limit_req_status 429;
  client_max_body_size 11m;
  client_body_timeout 60s;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header Host $host;
  proxy_read_timeout 60s;
  proxy_pass http://127.0.0.1:5017;
}
# Public product pages and their sitemap come from the backend.
location ~ ^/(?:products/|sitemap-products\.xml$) {
  limit_req zone=discovery burst=20 nodelay;
  limit_req_status 429;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header Host $host;
  proxy_read_timeout 20s;
  proxy_pass http://127.0.0.1:5017;
}
# Pages of the old site that Google still shows.
location ~ ^/vs-betalist/?$ { return 301 https://solosaas.co/betalist-alternative/; }
location ~ ^/vs-product-hunt/?$ { return 301 https://solosaas.co/product-hunt-alternative/; }
location ~ ^/(?:about-us|team)/?$ { return 301 https://solosaas.co/about/; }
location ~ ^/refund-policy/?$ { return 301 https://solosaas.co/refunds/; }
CONF
if ! sudo grep -q solosaas-speed "$conf"; then
  sudo sed -i '0,/^  root \/var\/www\/solo;/s||  root /var/www/solo;\n  include snippets/solosaas-speed.conf;|' "$conf"
fi
sudo sed -i 's/^\( *listen 443 ssl\);/\1 http2;/' "$conf"
sudo grep -q "include snippets/solosaas-speed.conf;" "$conf"
sudo nginx -t
sudo systemctl reload nginx
sleep 1
curl -fsS https://solosaas.co/api/health | grep -q '"ready":true'
[[ -f $HOME/nginx-solo-before-speed.conf ]] || sudo cp "$work/solo" "$HOME/nginx-solo-before-speed.conf"
echo "Settings are on. The old file is in ~/nginx-solo-before-speed.conf"
