#!/bin/bash
set -o errexit -o nounset -o pipefail
trap 'echo "pre-start.sh:$LINENO: command failed (exit $?): $BASH_COMMAND" >&2' ERR

tailscale wait --timeout=60s
host=$(hostname --short)
name=$(tailscale status --json | jq -er '.Self.DNSName | rtrimstr(".")')
if [[ ! $name =~ ^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$ || $host != "${name%%.*}" ]]; then
  echo "The hostname must match the Tailscale machine name." >&2
  exit 1
fi

if [[ $1 == web ]]; then
  echo "TAILSCALE_DNS_NAME=$name" > "$RUNTIME_DIRECTORY/tailscale.env"
  exit
fi

# Never let an empty bind address expose Caddy on every interface.
address=$(tailscale ip -4)
if [[ ! $address =~ ^100\.([0-9]{2,3})\.[0-9]{1,3}\.[0-9]{1,3}$ ]] ||
   (( 10#${BASH_REMATCH[1]} < 64 || 10#${BASH_REMATCH[1]} > 127 )); then
  echo "Invalid Tailscale IPv4 address." >&2
  exit 1
fi

if [[ $1 == validate ]]; then
  password=validation
else
  password=$(sed -n 's/^OPENCODE_SERVER_PASSWORD=//p' /etc/opencode-proxy/server.env)
  : "${password:?Missing OpenCode password.}"
fi
credentials=$(printf 'opencode:%s' "$password" | openssl base64 -A)

# Pass the substitutions through stdin to keep credentials out of the process list.
umask 077
rm -f "$RUNTIME_DIRECTORY/Caddyfile"
sed -f - "$(dirname -- "$0")/Caddyfile.template" > "$RUNTIME_DIRECTORY/Caddyfile" <<EOF
s|\${HOSTNAME}|$host|g
s|\${OPENCODE_BASIC_AUTH}|$credentials|g
s|\${TAILSCALE_DNS_NAME}|$name|g
s|\${TAILSCALE_IPV4}|$address|g
EOF
