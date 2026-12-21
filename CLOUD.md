# Vault on Cloudflare

Worker `sensed-vault` serves collection.sensed.fyi. The public picker is at / and the card app at /cards/. D1 `sensed-vault` is bound as DB. The private R2 bucket `sensed-vault-photos` is bound as PHOTOS.

## Access

Protect collection.sensed.fyi/cloud/* with a Cloudflare Access self-hosted application and a policy restricted to the owner. Keep the rest of the host public. Configure the Worker secrets ACCESS_ISSUER (the HTTPS team URL), ACCESS_AUD (the Vault application audience), and OWNER_EMAIL. Never commit credentials. The Worker verifies the signed Access assertion and owner identity on every private request.

- /cloud/login returns the owner to the card dashboard.
- /cloud/session and /cloud/storage report owner session and reserved storage.
- /cloud/library supports revision-checked GET and PUT. Metadata is stored as a single snapshot, limited to 1,990,000 bytes. Legacy card arrays remain readable. Current snapshots include custom PC names.
- /cloud/photos/:id stores compressed JPEG photos by content hash. Uploads finish before the library revision changes. Repeated content shares storage. Replaced and removed photos remain private unless used on another public card. Storage reservations include interrupted writes. The 5 GB Vault threshold is not a Cloudflare-wide spending cap.
- /showcase/library returns only explicitly permitted public fields. /showcase/cover selects up to three featured front images. /showcase/photos/:id verifies a current public reference before reading R2. The bucket itself must stay private.

## Deployment and verification

Run `npm ci`, `npm test` and `npm run deploy`. Only dist is published as static assets. Worker configuration lives in wrangler.toml. Check signed-out public routes, owner login redirects and missing photo responses. For an authenticated check, save a hidden card with photos, reload it and verify it is absent from the public preview. Publish only when ready.
