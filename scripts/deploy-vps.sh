#!/usr/bin/env bash
# Pubblica la versione locale sulla VPS: copia i sorgenti, compila lì e riavvia.
# Uso: scripts/deploy-vps.sh root@IP_VPS
set -euo pipefail
VPS="${1:?Uso: $0 root@IP_VPS}"
cd "$(dirname "$0")/.."

rsync -a --delete --exclude node_modules --exclude .next --exclude '.env*' --exclude .git \
  --exclude .playwright-mcp --exclude .impeccable --exclude public/uploads --exclude '*.tsbuildinfo' \
  ./ "$VPS:/opt/petti/src/"

ssh "$VPS" 'bash -s' <<'REMOTE'
set -euo pipefail
cd /opt/petti/src
set -a; . /etc/petti/petti.env; set +a
npm ci --include=dev --no-audit --no-fund --loglevel=error
npx next build
rsync -a --delete .next/standalone/ /opt/petti/app/ --exclude .next/cache
rsync -a --delete .next/static/ /opt/petti/app/.next/static/
rsync -a --delete public/ /opt/petti/app/public/
mkdir -p /opt/petti/app/.next/cache
chown -R petti:petti /opt/petti/app
restorecon -R /opt/petti/app/.next/static
systemctl restart petti
sleep 3
curl -sf -o /dev/null http://127.0.0.1/ && echo "Deploy ok"
REMOTE
