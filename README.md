# Vault

Open **landing.html** for the local collection picker, or **index.html** for the card dashboard. Sports Cards is active. NASCAR Diecast and Vinyl are previews. The camera buttons set local cover photos.

## Try a card

1. Choose Add card. This switches the fictional demo to your local collection.
2. For a Maddy Siegrist or Jacy Sheldon card, choose Find PC card. Search the selected checklists by player, season, product, insert or number. Click Source to review the release. Choose an entry to populate the editor.
3. For any player, type a name and choose a sport. In Product / series try a phrase such as `2024 WNBA Panini Prizm`. Pick a result to fill the series, manufacturer, year and unambiguous league. Arrow keys and Enter select a highlighted option. You can enter custom values.
4. Choose Base or Insert. Either can be a parallel, rookie, autograph, memorabilia or numbered card. Check the finish against the actual card. Suggestions span seasons and formats. Season matches appear first when documented.
5. Save card, or choose Save + next in series for a batch. Keep player also carries over the name, team and school. Card number, tags, parallel and photo reset for each copy.

## Browse and organize

- My cards → Home → Player PC creates a player collection that automatically includes matching names. Removing a custom PC keeps the cards.
- The Maddy and Jacy binder checklists each track 15 selected entries. A matching finish counts once toward progress regardless of quantity. Matching uses player, sport, league, season, maker, series, number, kind and insert name. Entries with missing or differently formatted fields may need edits to match.
- Combine sport, Base / Insert and trait filters. A profile shows details and supports editing or adding one copy.
- The four sport scripts contain product suggestions with reference URLs. This is a curated guide, not a comprehensive year-by-year checklist, photo service or authentication system.

## Local data

Data stays in the current browser on this device. Clearing site data, moving local files or changing origin may make it unavailable. Before moving to a hosted site, use My cards → Home → Backup & export. JSON includes personal card records and front photos. CSV excludes photos. Custom cover images and PC settings are local and excluded from both formats. Import keeps existing records and skips exact copies. Changed quantities import as separate records. Save backups privately.

## Development

Run `npm ci`, `npm test` and `node build.cjs`. The static output is in dist with the picker at / and dashboard at /cards/. The source dashboard remains index.html for compatibility with the original local prototype. Vault is hosted at https://collection.sensed.fyi. See CLOUD.md for owner access setup and deployment.

