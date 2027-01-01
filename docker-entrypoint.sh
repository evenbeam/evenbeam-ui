#!/bin/sh
# Runs once when the container starts (NOT at `docker build` time). This is
# what lets you change which backend the UI talks to -- e.g. point it at an
# external Ollama, a remote Evenbeam instance, or a different lab port set --
# just by editing `environment:` in docker-compose.yml and restarting the
# container, with no rebuild of the image.
set -eu

: "${STUDIO_CORE_UPSTREAM:=http://studio-core:8000}"
: "${RAG_LAB_URL:=http://localhost:8002}"
: "${PROMPTOPS_LAB_URL:=http://localhost:8003}"
: "${SCHEMA_LAB_URL:=http://localhost:8004}"
: "${REVIEW_LAB_URL:=http://localhost:8005}"
: "${MEMORY_LAB_URL:=http://localhost:8006}"

cat > /usr/share/nginx/html/config.js <<EOF
window.__APP_CONFIG__ = {
  RAG_LAB_URL: "${RAG_LAB_URL}",
  PROMPTOPS_LAB_URL: "${PROMPTOPS_LAB_URL}",
  SCHEMA_LAB_URL: "${SCHEMA_LAB_URL}",
  REVIEW_LAB_URL: "${REVIEW_LAB_URL}",
  MEMORY_LAB_URL: "${MEMORY_LAB_URL}"
};
EOF

# nginx does not read environment variables in its config.
sed -i "s|__STUDIO_CORE_UPSTREAM__|${STUDIO_CORE_UPSTREAM}|" /etc/nginx/conf.d/default.conf

# TRUSTED_PROXY: the address of a proxy in front of this server, for example
# Caddy with HTTPS. The address of the visitor is then taken from its header.
# Without it that header counts for nothing: anyone can write one.
if [ -n "${TRUSTED_PROXY:-}" ]; then
  printf 'set_real_ip_from %s;\nreal_ip_header X-Forwarded-For;\n' "$TRUSTED_PROXY" > /etc/nginx/trusted-proxy.conf
else
  : > /etc/nginx/trusted-proxy.conf
fi

exec nginx -g "daemon off;"
