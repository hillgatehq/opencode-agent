# Hillgate OpenCode Agent

Use `https://<hostname>.hillgate.com` or the machine's Tailscale HTTPS address in a browser or the mobile app. **Anyone
who can reach TCP 443 has access to OpenCode as root.**

Before Caddy starts, `authorization.ts` reads the OpenCode server password from `/etc/opencode-proxy/server.env`. Caddy
replaces the Authorization header on every upstream request with Basic credentials using `opencode` and that password.
Keep `/run/caddy/authorization` private because it contains the Base64-encoded password. After rotating the password,
restart `opencode-web.service` to reload both services.

## Installation

### Prerequisites

- A Linux host with systemd, curl, tar, gzip, jq and OpenSSL.
- Tailscale with MagicDNS and HTTPS certificates enabled. Match the machine name to the short hostname and restrict TCP
  ports 80 and 443 to trusted administrators.
- The Hillgate DNS record, challenge CNAME to `<hostname>.acme.hillgate.com`, matching Tailscale tag and ACME relay
  grant.

### Docker

Run the following commands over SSH as root. On a new host, use Docker's
[convenience script](https://docs.docker.com/engine/install/ubuntu/#install-using-the-convenience-script):

```bash
curl --fail --silent --show-error --location https://get.docker.com | sh
```

### Node.js

Install [Node.js 26 with nvm](https://nodejs.org/en/download):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.42.0/install.sh | bash
\. "$HOME/.nvm/nvm.sh"
nvm install 26
```

Copy the binary to the path used by the Caddy pre-start command:

```bash
install --mode=0755 "$(nvm which 26)" /usr/local/bin/node
```

### OpenCode

Run the [OpenCode v2 installer](https://opencode.ai/docs/) as root:

```bash
curl -fsSL https://opencode.ai/v2/install | bash
/root/.opencode/bin/opencode --version
```

### Install the Hillgate agent

```bash
curl --fail --silent --show-error --location \
  https://raw.githubusercontent.com/hillgatehq/opencode-agent/main/install.sh | bash
```

The installer starts OpenCode in `/root/core` on `127.0.0.1:4096`. Caddy stores certificates in the `caddy-data` volume.

## Operation

At startup, `pre-start.sh` fills in the hostname, Tailscale DNS name and IPv4 address. Caddy binds only to that address.
After a hostname or address change, restart both services and check the generated files:

```bash
systemctl restart opencode-web.service
cat /run/opencode-web/tailscale.env /run/caddy/Caddyfile
journalctl --unit caddy.service --unit 'opencode-*.service' --lines 30
```

Restarting `opencode-web.service` also restarts Caddy.
