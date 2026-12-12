# Collection presentation

Decision: the site is a shelf. Games stand on planks either face-out (box art)
or spine-out (vertical spines in case colours), grouped by platform behind
bookends. Hardware pages are face-out only.

## How we got here (2026-12-11)

- Gradient/glass design, then "warm paper + serif" archive design: both read as
  LLM defaults to the owner. Rejected.
- Prototyped three directions with real data: A shelf of spines, B dense
  ledger table, C cover wall. Owner picked A+C, rejected B (spreadsheet).
- First synthesis had horizontal spines, cropped covers (object-fit: cover on a
  fixed 5:7 box) and loud generated placeholders. Feedback: spines should be
  vertical like books, crops and placeholders were jarring. Current design is
  the second iteration. Don't reintroduce fixed-aspect cropping or bold
  placeholder cases.

## Layout invariants (`src/pages/layout.ts`, `src/pages/shelf.ts`)

- Server-rendered. Pages query D1 directly (`listItems`) and emit every item
  once; the same `.item` element renders as a cover (`.face`), a spine
  (`.spine`) or a shelf tag (`.tag`) depending on `html[data-view]` and the
  `.can-spine` class on the shelf. No client-side templating.
- Planks are a `repeating-linear-gradient` with period `--row`; every item and
  bookend is exactly `--row` tall and bottom-aligned, so items sit on planks.
  Anything added to the shelf flow must also be one row tall, or planks drift.
- `--s` scales everything (1 desktop, .72 under 760px).
- Package proportions come from `getPackaging()` in `src/utils/platforms.ts`:
  colour plus real height/thickness in mm. Face height = height x 1.05px; spine
  width = 16px + thickness x .8px (real thickness is too thin for text).
  Hardware ignores packaging height and uses 150mm for all items.
- Box art keeps its own aspect ratio (height fixed, width auto). Wide SNES/N64
  boxes are wide on purpose.
- Spine colour = case colour mixed ~26% into charcoal, cap ~75%. Mixing keeps
  29 platform colours from clashing; text is always light.
- Platform logos only appear on light "label" tiles (`--label`) so black and
  coloured wordmarks both read on the dark page. White-silhouette filters were
  tried and break filled logos (Switch became a white square).
- Spine view is a view toggle, persisted in `localStorage.view` and `?view=`;
  an inline head script applies it before first paint.
- Client state (q, platform, sort, view) mirrors into the query string.
  Games default to platform order (bookends visible); hardware defaults to
  title order because most hardware platforms have one or two items.
- The detail `<dialog>` is filled with `textContent`; JSON for it is embedded
  with `<` escaped. Server HTML goes through `escapeHtml`. Keep both.
- Font: Archivo variable (wdth 62-125, wght 400-800), latin subset,
  self-hosted at `/fonts/archivo.woff2` (OFL, `src/assets/fonts/OFL.txt`).

## Cover art

- Stored in R2 bucket `game-collection-covers` as `covers/<item_id>` (GAMEYE
  "large" thumbnail, ~1024px webp). Bucket is declared in the owner's
  tf/cloudflare repo.
- `/covers/:itemId?w=320|480&v=<checked_at>` resizes through the Images
  binding and caches with the Cache API, immutable. Only the two widths are
  accepted so query strings can't mint transformations.
- Chosen over hosted Cloudflare Images: wrangler's OAuth has no Images scope,
  so uploads would need an API token in the import environment; the R2 +
  binding route needs no secrets and still gets Images resizing.
- Covers are filled by the importer (see `gameye-import.md`); the browser
  never calls GAMEYE. Items without art render a quiet blank case.

## Platform artwork

- `src/assets/platforms/` holds sourced SVG logos with provenance in
  `sources.json`/`NOTICE.md`. Review the actual image when choosing a variant;
  several upstream filenames show the wrong model (DS Lite, New 3DS XL, PS4
  Pro). `/icons/:filename` serves them; `?v=4` busts old immutable caches.
