# Bare-domain redirector (`jyt-apex`, jyt#2636)

Partner bare domains (`aurumkashmir.com`) can't CNAME to Cloudflare, and our
custom hostnames can't take a bare domain without Enterprise. So a bare domain
points an **A record at `161.33.87.30`** (reserved IP, Oracle CELIA account,
Melbourne, instance `jyt-apex`), and Caddy answers
`https://<domain>/<path>` → **301** → `https://www.<domain>/<path>`. The www
address is a Cloudflare custom hostname served by `jyt-sf-router`.

Partner DNS: `A @ -> 161.33.87.30` and `CNAME www -> mt.cicilabel.com`.

- Certificates: Let's Encrypt, issued on demand on the first HTTPS visit, **only**
  for allowed domains. Allowed = an (empty) file in `/etc/caddy/apex/`, or the
  backend says yes: `GET https://v3.jaalyantra.com/web/storefront/apex-allowed?domain=<domain>`
  returns 200 when the domain (or its www) is a partner's connected custom
  domain (jyt#2636). So connecting the domain on the partner is enough; the
  file is only an override (`sudo touch /etc/caddy/apex/<domain>`, no reload).
- Health: `http://161.33.87.30/healthz` → `ok`.
- Network: subnet `jyt-apex-subnet` (10.20.2.0/24) in `jyt-web-vcn`, security
  list `jyt-apex-sl`: 80/443 from anywhere, 22 from one admin /32.
- Built from `cloud-init.yaml` (A1 Flex 1 OCPU / 2 GB, Ubuntu 24.04).

The IP must never change: partners have it in their DNS. Keep the public IP
**reserved** and reattach it to any replacement instance.

## kindhealth.tech (served, not just redirected)

`kindhealth.tech` DNS is at Spaceship (not Cloudflare): `A @` and `A www` →
161.33.87.30. Caddy sends `www.kindhealth.tech` to **Anubis** (open-source bot
check, `anubis@kindhealth`, `/etc/anubis/kindhealth.env`, listens on
127.0.0.1:8923), which proxies to the Melbourne site box over the private
network (`10.20.1.212:3000`; web-jyt compose binds that address; OCI security
list `jyt-web-subnet` allows TCP 3000 from 10.20.2.0/24 only). The bare domain
308s to www. Browsers solve a small proof-of-work once; verified search
crawlers pass; a fake Googlebot UA is challenged.
