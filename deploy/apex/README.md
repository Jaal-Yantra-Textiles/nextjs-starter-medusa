# Bare-domain redirector (`jyt-apex`, jyt#2636)

Partner bare domains (`aurumkashmir.com`) can't CNAME to Cloudflare, and our
custom hostnames can't take a bare domain without Enterprise. So a bare domain
points an **A record at `161.33.87.30`** (reserved IP, Oracle CELIA account,
Melbourne, instance `jyt-apex`), and Caddy answers
`https://<domain>/<path>` → **301** → `https://www.<domain>/<path>`. The www
address is a Cloudflare custom hostname served by `jyt-sf-router`.

Partner DNS: `A @ -> 161.33.87.30` and `CNAME www -> mt.cicilabel.com`.

- Certificates: Let's Encrypt, issued on demand on the first HTTPS visit, **only**
  for domains with an (empty) file in `/etc/caddy/apex/`. Add a partner:
  `sudo touch /etc/caddy/apex/<domain>` (no reload needed).
- Health: `http://161.33.87.30/healthz` → `ok`.
- Network: subnet `jyt-apex-subnet` (10.20.2.0/24) in `jyt-web-vcn`, security
  list `jyt-apex-sl`: 80/443 from anywhere, 22 from one admin /32.
- Built from `cloud-init.yaml` (A1 Flex 1 OCPU / 2 GB, Ubuntu 24.04).

The IP must never change: partners have it in their DNS. Keep the public IP
**reserved** and reattach it to any replacement instance.
