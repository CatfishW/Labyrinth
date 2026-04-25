#!/usr/bin/env bash
# Labyrinth — build + deploy to tang-server-org behind nginx on yanlai.agaii.org/Labyrinth
# Usage: ./deploy.sh [frontend|backend|all]  (defaults to all)

set -euo pipefail

SSH_HOST="tang-server-org"
SUDO_PASS="Tang123"
SITE_ROOT="/www/wwwroot/yanlai.agaii.org"
FRONT_DIR="${SITE_ROOT}/Labyrinth"
BACK_DIR="${SITE_ROOT}/Labyrinth-backend"
MEDIA_DIR="${BACK_DIR}/media"
DATA_DIR="${BACK_DIR}/data"
NGINX_EXT_DIR="/www/server/panel/vhost/nginx/extension/yanlai.agaii.org"
SERVICE_NAME="labyrinth-backend.service"
BACKEND_PORT=16891
NGINX_BIN="/www/server/nginx/sbin/nginx"

target="${1:-all}"
ROOT="$(cd "$(dirname "$0")" && pwd)"

remote_sudo() {
  # Pipe password over stdin so the command line itself never contains it.
  ssh "$SSH_HOST" "sudo -S -p '' bash -lc \"$1\"" <<<"$SUDO_PASS"
}

remote_sh() {
  ssh "$SSH_HOST" "bash -lc \"$1\""
}

section() { printf "\n\033[1;36m>> %s\033[0m\n" "$*"; }

deploy_frontend() {
  section "Build frontend"
  (cd "$ROOT/frontend" && npm install --silent --no-audit --no-fund && npm run build)

  section "Sync dist -> $FRONT_DIR"
  remote_sudo "mkdir -p '$FRONT_DIR' && chown -R www:www '$FRONT_DIR'"
  rsync -az --delete "$ROOT/frontend/dist/" "$SSH_HOST:/tmp/labyrinth_dist/"
  remote_sudo "rsync -a --delete /tmp/labyrinth_dist/ '$FRONT_DIR/' && chown -R www:www '$FRONT_DIR' && rm -rf /tmp/labyrinth_dist"
}

deploy_backend() {
  section "Sync backend source -> $BACK_DIR"
  remote_sudo "mkdir -p '$BACK_DIR' '$MEDIA_DIR' '$DATA_DIR'"
  rsync -az --delete \
    --exclude '__pycache__' \
    --exclude '.venv' \
    --exclude 'data' \
    --exclude 'media' \
    --exclude '.env' \
    "$ROOT/backend/" "$SSH_HOST:/tmp/labyrinth_backend/"
  remote_sudo "rsync -a \
    --exclude '__pycache__' \
    --exclude '.venv' \
    --exclude 'data' \
    --exclude 'media' \
    --exclude '.env' \
    /tmp/labyrinth_backend/ '$BACK_DIR/' && rm -rf /tmp/labyrinth_backend"

  section "Create / update .env (only if missing)"
  local jwt_secret
  jwt_secret="$(openssl rand -hex 32 2>/dev/null || python3 -c 'import secrets; print(secrets.token_hex(32))')"
  remote_sudo "if [ ! -f '$BACK_DIR/.env' ]; then
    cat > '$BACK_DIR/.env' <<ENV
LABYRINTH_HOST=127.0.0.1
LABYRINTH_PORT=$BACKEND_PORT
LABYRINTH_ROOT_PATH=/Labyrinth/api
LABYRINTH_DB_URL=sqlite+aiosqlite:///$DATA_DIR/labyrinth.db
LABYRINTH_MEDIA_DIR=$MEDIA_DIR
LABYRINTH_PUBLIC_MEDIA_BASE=/Labyrinth/media
LABYRINTH_JWT_SECRET=$jwt_secret
LABYRINTH_JWT_HOURS=336
LABYRINTH_CORS_ORIGINS=https://yanlai.agaii.org
LABYRINTH_AI_BASE_URL=
LABYRINTH_AI_API_KEY=
LABYRINTH_AI_MODEL=
LABYRINTH_AI_ENDPOINTS_JSON=
LABYRINTH_AI_ROUTER_RETRY_LIMIT=1
LABYRINTH_XAI_BASE_URL=https://api.agaii.org/grok/v1
LABYRINTH_XAI_API_KEY=
LABYRINTH_XAI_FAST_MODEL=grok-4.1-fast
LABYRINTH_MAX_UPLOAD_MB=15
ENV
    chmod 600 '$BACK_DIR/.env'
  fi"

  section "venv + deps"
  remote_sudo "cd '$BACK_DIR' && \
    if [ ! -x .venv/bin/python ]; then python3 -m venv .venv; fi && \
    .venv/bin/pip install --upgrade pip --quiet && \
    .venv/bin/pip install -r requirements.txt --quiet"

  section "Install systemd unit"
  scp "$ROOT/systemd/labyrinth-backend.service" "$SSH_HOST:/tmp/labyrinth-backend.service"
  remote_sudo "install -m 644 /tmp/labyrinth-backend.service /etc/systemd/system/$SERVICE_NAME && rm -f /tmp/labyrinth-backend.service && systemctl daemon-reload && systemctl enable $SERVICE_NAME && systemctl restart $SERVICE_NAME"

  section "Wait for backend"
  remote_sh "for i in 1 2 3 4 5 6 7 8 9 10; do curl -fsS http://127.0.0.1:$BACKEND_PORT/api/health && exit 0; sleep 1; done; echo 'timed out'; exit 1"
}

deploy_nginx() {
  section "Install nginx extension snippet"
  remote_sudo "mkdir -p '$NGINX_EXT_DIR'"
  scp "$ROOT/nginx/labyrinth.conf" "$SSH_HOST:/tmp/labyrinth.conf"
  remote_sudo "install -m 644 /tmp/labyrinth.conf '$NGINX_EXT_DIR/labyrinth.conf' && rm -f /tmp/labyrinth.conf && '$NGINX_BIN' -t && '$NGINX_BIN' -s reload"
}

case "$target" in
  frontend) deploy_frontend; deploy_nginx ;;
  backend)  deploy_backend;  deploy_nginx ;;
  nginx)    deploy_nginx ;;
  all|*)    deploy_backend; deploy_frontend; deploy_nginx ;;
esac

section "Done — https://yanlai.agaii.org/Labyrinth/"
