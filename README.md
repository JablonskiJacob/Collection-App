# Vault

[Home](https://collection.sensed.fyi/) · [Sports cards](https://collection.sensed.fyi/cards/) · [Visitor preview](https://collection.sensed.fyi/cards/?showcase)

## Owner quick start

1. Open Sports Cards and use **Owner sign-in**. The owner dashboard loads the current D1 library. Signed-out visitors get the read-only showcase.
2. Select **Add card**. Search the Maddy Siegrist and Jacy Sheldon checklists with **Card lookup** or enter a player manually. The PC match button narrows the list as you enter details.
3. Choose a sport. In Product / series, try `2024 WNBA Panini Prizm`. Select a result to fill in the product, maker, year and league when unambiguous. Custom text is supported.
4. Choose Base or Insert. Parallel, RC, autograph, memorabilia and numbered flags are independent. Verify the actual finish and printed number. The product guide combines references from different releases. The PC checklists are curated subsets.
5. Add the front and back photos if available. Check **Hide from public view** for anything private. Public entries show both photos. Check for visible prices, addresses or other personal information in photos before publishing. The price fields are owner-only.
6. Save and look for **Saved to cloud ✓**. For batch entry, **Save + next in series** carries over product details. **Keep player** also keeps the player, team and school.
7. Use **Feature** on a public card to highlight it. The homepage uses dedicated still-life covers for each collection. The public showcase supports individual share links and filtering by player, sport, PC, team and type.

## Data and privacy

- Card edits and custom PC names save to Cloudflare. Other open owner tabs check for changes on focus and every 90 seconds when visible. Close an open editor before refreshing. A stale save is rejected to protect the newer library.
- Hidden cards and their prices stay out of the public API. Hiding revokes the public card link and photo access on subsequent requests. An identical image also used by a public card remains available. Hiding cannot retract previously downloaded files.
- Hiding a listing hides all of its copies. Separate public and hidden listings are supported. Removing a custom PC keeps its cards. Custom cover overrides are browser-local.
- **Account → Backup & export** exports private JSON with both photos or CSV without photos. Both contain price information. Save these files privately. Backups contain records, not custom PC lists, covers or permanent link IDs. Reimporting a deleted card creates a new link.
- Imports preserve existing cards and skip exact duplicates. Different fields or quantities can create additional listings. Check the public count before confirming or import everything as hidden.

## Development

Use a current Node release with node:sqlite support (tested on Node 25). Run `npm ci` and `npm test`. The tests build the static files and use simulated browser sessions, in-memory SQLite and test photo storage. No production credentials are needed.

Opening landing.html and index.html via file:// keeps the earlier local prototype and its browser-only data available. Its demo entries are excluded from the hosted build. Existing local data is never published automatically. To move it, export a local JSON backup and import it into the hosted account. See [Cloudflare configuration](CLOUD.md).
