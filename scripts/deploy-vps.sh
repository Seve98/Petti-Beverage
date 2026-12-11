#!/usr/bin/env bash
# Deploy manuale (di norma lo fa la GitHub Action a ogni push su main).
# Pubblica l'ultimo commit locale: le modifiche non committate NON vengono incluse.
# Uso: scripts/deploy-vps.sh [root@IP_VPS]
set -euo pipefail
VPS="${1:-root@217.154.172.218}"
cd "$(dirname "$0")/.."
git archive --format=tar.gz HEAD | ssh "$VPS" /usr/local/bin/petti-deploy
