#!/bin/bash
set -o errexit -o nounset -o pipefail
trap 'echo "install.sh:$LINENO: command failed (exit $?): $BASH_COMMAND" >&2' ERR

stage=$(mktemp --directory)
trap 'rm -rf -- "$stage"' EXIT

# When piped to Bash, run the installer and its files from the same GitHub snapshot.
if [[ -z ${BASH_SOURCE[0]:-} ]]; then
  curl --fail --silent --show-error \
    https://codeload.github.com/hillgatehq/opencode-agent/tar.gz/refs/heads/main \
    | tar --extract --gzip --directory "$stage" --strip-components=1
  bash "$stage/install.sh" || exit $?
  exit
fi

cd -- "$(dirname -- "$0")"
/usr/local/bin/node --version
/root/.opencode/bin/opencode --version

units=/etc/systemd/system
config=/etc/opencode-proxy
if [[ -e $units/caddy.service ]] || systemctl cat caddy.service >/dev/null 2>&1; then
  if ! grep -Fq '/etc/opencode-proxy/pre-start.sh caddy' "$units/caddy.service" 2>/dev/null; then
    echo "Another installation manages caddy.service." >&2
    exit 1
  fi
fi

RUNTIME_DIRECTORY="$stage" bash etc/opencode-proxy/pre-start.sh caddy || exit $?
echo 'header_up Authorization "Basic validation"' > "$stage/authorization"
docker build --tag hillgate/caddy:acme-relay opt/caddy
docker run --rm --network none --volume "$stage/Caddyfile:/etc/caddy/Caddyfile:ro" \
  --volume "$stage/authorization:/etc/caddy/authorization:ro" \
  hillgate/caddy:acme-relay caddy validate --config /etc/caddy/Caddyfile

mkdir --parents /root/core
install --directory --mode=0700 "$config"
if [[ ! -e $config/server.env ]]; then
  password=$(openssl rand -hex 36)
  (umask 077
   printf 'OPENCODE_SERVER_PASSWORD=%s\n' "$password" > "$config/server.env")
fi
chmod 0600 "$config/server.env"
if ! grep --quiet '^OPENCODE_SERVER_PASSWORD=.' "$config/server.env"; then
  echo "Missing OpenCode password in $config/server.env." >&2
  exit 1
fi

install --mode=0600 etc/opencode-proxy/{Caddyfile.template,authorization.ts,pre-start.sh} "$config/"
install --mode=0644 etc/systemd/system/*.service "$units/"

systemctl daemon-reload
systemctl enable --now opencode-web.service caddy.service
