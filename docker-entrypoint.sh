#!/bin/sh
# Runs once when the container starts (NOT at `docker build` time). This is
# what lets you change which studio-core the UI talks to, by editing
# `environment:` in docker-compose.yml, with no rebuild of the image.
set -eu

: "${STUDIO_CORE_UPSTREAM:=http://studio-core:8000}"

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
