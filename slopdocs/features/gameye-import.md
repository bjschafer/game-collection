# GAMEYE snapshot import

Decision: treat each `.ged` export as the complete source of truth for the four
collection tables (`ownership`, `backlog`, `tags`, `owned_items_tags`). Replace
those tables on import instead of merging rows.

- The previous `INSERT OR IGNORE` recipe preserved stale versions of existing
  UUIDs and never reflected deletions. It could report success without syncing.
- `scripts/import-gameye.mjs` checks the ZIP member, SQLite integrity, required
  tables/columns, and a non-empty ownership table before generating SQL.
- Local D1 is the default target. Production requires the explicit `--remote`
  flag and gets a timestamped `wrangler d1 export` backup before replacement.
- Account and sync-internal GAMEYE tables are intentionally excluded. The viewer
  does not use them, and importing them would copy private or device-specific
  state without a product reason.
- A snapshot replacement also absorbs upstream GAMEYE schema additions in the
  selected tables. The importer keeps a small required-column guard for fields
  the viewer depends on.
- `--prepare-only` is the escape hatch for inspecting or manually applying the
  generated D1-compatible SQL.

## Cover sync

- After every applied import (and alone with `--covers-only`), the importer
  fills the `covers` table and the `game-collection-covers` R2 bucket.
  `covers` is not one of the replaced snapshot tables, so it survives imports.
- Only items without a `covers` row are looked up, plus art-less rows older
  than 30 days. Rows are written after their R2 batch uploads, so an
  interrupted sync resumes where it stopped.
- GAMEYE's item API (`/api/items/<id>`) is behind a Cloudflare rate limit with
  no Retry-After: a few hundred quick requests get 429s that can last well
  over ten minutes. The importer spaces lookups 700ms apart, backs off three
  times, then stops cleanly and asks for a rerun. The thumbnail CDN
  (`dt.gameye.app`) has not rate limited.
- Image type 0 is the front cover; 13 (3D box render) is the fallback.
  `covers.width/height` are GAMEYE's reported original size; the page only
  uses them for aspect ratio.
- Uploads use `wrangler r2 bulk put` and `wrangler d1 execute`, so the
  importer needs only wrangler's login, no API tokens.
