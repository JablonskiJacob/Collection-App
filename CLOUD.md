# Roster on Cloudflare

This is a rollout plan. The prototype keeps cards in the current browser. There is no hosted database, owner login or public gallery yet.

## Decisions before deployment

- Which existing Sensed site should we use as the login reference? A repository link or the relevant configuration with secrets removed will help identify whether it uses Cloudflare Access or an application session.
- Which existing identity should have owner access? Configure it privately during setup. Never commit credentials or tokens.
- Should visitors see selected cards or entire PCs? Start with individual cards marked public. Keep new additions private until explicitly shared.

## Proposed routes and storage

Use one Worker at `collection.sensed.fyi`. Serve the landing page at `/`, the public gallery at `/cards` and the owner workspace at `/manage`. Reserve `/diecast` for later.

- Protect `/manage/*` and `/api/owner/*` including their base paths. Validate the existing login and check owner identity on every private request, including photo reads. Reject cross-origin writes and disable caching for private responses.
- Store card records and quantities in D1. Link players to schools so adding a school once updates all matching cards. Count each record once across overlapping PCs and teams.
- Keep photos in a private R2 bucket. Serve public thumbnails through the Worker after checking publication status. Strip image metadata before sharing.
- Make `/api/public/*` read-only. Return only published card details and approved images. Exclude notes, prices, storage locations and account information. Compute public totals from published records only.

## Rollout checks

1. Confirm the login pattern and review usage limits and billing requirements before enabling services. Start without hosted photos if storage requires an unwanted commitment.
2. Test in a preview environment with fictional records. Verify anonymous and non-owner requests cannot read private data or change cards. Unpublish a card and verify its direct photo URL stops working.
3. Export the local collection, including photos, from the original browser. Test a repeatable import that skips demo cards and avoids duplicate quantities. Compare unique cards, total copies and images before switching to hosted storage.
4. Connect the subdomain after the owner flow and backup restore pass. Review the gallery signed out before sharing it.
