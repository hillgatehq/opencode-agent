# Hillgate OpenCode Agent

Use `https://<hostname>.hillgate.com` or the machine's Tailscale HTTPS address in a browser or the mobile app. **Anyone
who can reach TCP 443 has access to OpenCode as root.**

Before Caddy starts, `pre-start.sh` reads the OpenCode server password from `/etc/opencode-proxy/server.env` and
Base64-encodes `opencode:<password>` in `/run/caddy/caddy.env`. Keep both files private. Caddy loads the latter with
`--envfile` and replaces the Authorization header on every upstream request. After rotating the password, restart
`opencode-web.service` to reload both services.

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
