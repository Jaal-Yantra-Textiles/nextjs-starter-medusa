# Partner-store router on Cloudflare (`jyt-sf-router`, jyt#2636)

The free-plan replacement for the Vercel `storefront-shared` router. It forwards
partner hosts to the self-hosted origin (`sf-origin.jaalyantra.com`, AWS
Frankfurt) with the origin's trust secret, the shop host and the buyer's
country, and retries GET/HEAD once on the standby (`sf-standby.cicilabel.com`)
on a network error or 502/503/504.

- **Hosts in our zone** (`<shop>.cicilabel.com`): DNS `CNAME -> mt.cicilabel.com`
  (proxied) plus a Worker route `<host>/*` -> `jyt-sf-router`.
- **Partner-owned domains** (new partners): Cloudflare for SaaS custom hostname
  on the cicilabel.com zone (fallback origin `mt.cicilabel.com`); the partner adds
  `CNAME -> mt.cicilabel.com`; the backend's cloudflare-workers-provider adds the
  hostname and its Worker route.
- The 8 partner domains already pointing at Vercel stay on the Vercel router.

Deploy: `CLOUDFLARE_ACCOUNT_ID=9719d38e64dffe8fd6982afb3a7b25f6 npx wrangler deploy`
Secret: `aws ssm get-parameter --region eu-central-1 --name /jyt/sf-origin/ORIGIN_PROXY_SECRET --with-decryption --query Parameter.Value --output text | npx wrangler secret put ORIGIN_PROXY_SECRET`

Rollback for a moved `cicilabel.com` host: delete its Worker route and set its
DNS back to the CNAME it had (`cname.vercel-dns.com` or
`e63093682318c0dc.vercel-dns-017.com`, DNS only).
