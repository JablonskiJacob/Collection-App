# Vault on Cloudflare

Worker sensed-vault serves collection.sensed.fyi and binds D1 sensed-vault as DB. Static assets are public. The signed-out site uses sample cards and browser-local data. There is no public gallery of owner records.

## Owner setup

Create a separate Cloudflare Access self-hosted application for collection.sensed.fyi/cloud/* with an allow policy restricted to the owner email. Keep the rest of the domain public. Use the existing Sensed identity provider. Do not reuse another application's audience.

Configure the Worker secrets with Wrangler secret put for ACCESS_ISSUER (the https team URL), ACCESS_AUD (the Vault application audience), and OWNER_EMAIL. Keep secrets out of source control. Until configured, the Cloud button stays hidden and library access fails closed.

Verify the owner can sign in, compare the local and remote library and explicitly upload a small test snapshot. Verify a signed-out browser cannot read /cloud/library. The D1 table is created on first authorized library access. Updates require a matching revision. New snapshots store card metadata and photo IDs in D1 (1,990,000 bytes maximum). Owner-only JPEG uploads use the private sensed-vault-photos R2 bucket. Vault reserves up to 5 GB of distinct photos, including retained photos and reservations from interrupted writes. This is not a billing cap. Custom covers remain local. Back up local data before moving between origins.

## Deploy

Use npm ci, npm test and npm run deploy. Only dist is published as static assets. The worker and custom domain are configured in wrangler.toml.
