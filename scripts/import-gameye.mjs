#!/usr/bin/env node

import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const COLLECTION_TABLES = ['ownership', 'backlog', 'tags', 'owned_items_tags'];
const REQUIRED_OWNERSHIP_COLUMNS = [
  'item_id',
  'platform_id',
  'country_id',
  'category_id',
  'title',
  'uuid',
];

function fail(message) {
  console.error(`\nImport stopped: ${message}`);
  process.exit(1);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.error)
    fail(`${command} is required but could not be started (${result.error.message})`);
  if (result.status !== 0) {
    fail(`${command} failed${result.stderr ? `:\n${String(result.stderr).trim()}` : ''}`);
  }
  return result.stdout ?? '';
}

function parseArguments(argv) {
  const options = {
    target: 'local',
    database: 'games_owned',
    prepareOnly: false,
    coversOnly: false,
    output: null,
  };
  let source = null;

  for (const argument of argv) {
    if (argument === '--remote') options.target = 'remote';
    else if (argument === '--local') options.target = 'local';
    else if (argument === '--prepare-only') options.prepareOnly = true;
    else if (argument === '--covers-only') options.coversOnly = true;
    else if (argument.startsWith('--database='))
      options.database = argument.slice('--database='.length);
    else if (argument.startsWith('--output='))
      options.output = resolve(argument.slice('--output='.length));
    else if (argument.startsWith('-')) fail(`unknown option ${argument}`);
    else if (source) fail('provide exactly one .ged file');
    else source = resolve(argument);
  }

  if (options.coversOnly) {
    if (source || options.prepareOnly) fail('--covers-only takes no .ged file or --prepare-only');
    return options;
  }
  if (!source) {
    fail('provide a GAMEYE export, for example: npm run import:gameye -- collection.ged');
  }
  if (!source.toLowerCase().endsWith('.ged')) fail('the input file must end in .ged');
  return { ...options, source };
}

function d1Execute(options, args, runOptions) {
  return run(
    'npx',
    ['wrangler', 'd1', 'execute', options.database, `--${options.target}`, ...args],
    runOptions,
  );
}

function d1Query(options, statement) {
  return JSON.parse(d1Execute(options, ['--json', '--command', statement]))[0].results;
}

const sleep = (milliseconds) => new Promise((done) => setTimeout(done, milliseconds));

const COVER_BUCKET = 'game-collection-covers';
const GAMEYE_ITEM_API = 'https://www.gameye.app/api/items/';
const GAMEYE_THUMBNAILS = 'https://dt.gameye.app/data/streaming/images/items/v1/thumbs/large/';
const USER_AGENT = 'Braxton-Game-Collection/1.0 (+https://games.whizkid.dev)';
// GAMEYE starts answering 429 after a few hundred quick lookups.
const LOOKUP_INTERVAL_MS = 700;
const COVER_BATCH_SIZE = 25;
// Items without art are looked up again after this long, in case GAMEYE adds some.
const MISSING_COVER_RECHECK_SECONDS = 30 * 24 * 60 * 60;

class RateLimited extends Error {}

async function lookUpCover(itemId) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(`${GAMEYE_ITEM_API}${itemId}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (response.status === 429) {
      // GAMEYE's limiter sends no Retry-After and can hold for a long time.
      if (attempt > 3) throw new RateLimited();
      console.log(`  GAMEYE rate limit; waiting ${60 * attempt}s…`);
      await sleep(60_000 * attempt);
      continue;
    }
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`GAMEYE returned ${response.status}`);

    const { images } = await response.json();
    // Image type 0 is the front cover; 13 is a 3D box render, used when no scan exists.
    const image = images?.['0']?.[0] ?? images?.['13']?.[0];
    return image ? { file: image.File, width: image.Width, height: image.Height } : null;
  }
}

async function syncCovers(options, workDirectory) {
  d1Execute(options, [
    '--command',
    'CREATE TABLE IF NOT EXISTS covers (item_id INTEGER PRIMARY KEY, width INTEGER, height INTEGER, checked_at INTEGER NOT NULL);',
  ]);
  const now = Math.floor(Date.now() / 1000);
  const pending = d1Query(
    options,
    `SELECT DISTINCT o.item_id FROM ownership o LEFT JOIN covers c ON c.item_id = o.item_id
     WHERE c.item_id IS NULL OR (c.width IS NULL AND c.checked_at < ${now - MISSING_COVER_RECHECK_SECONDS})
     ORDER BY o.item_id;`,
  ).map((row) => row.item_id);
  if (!pending.length) {
    console.log('Covers are up to date.');
    return;
  }

  console.log(`Looking up covers for ${pending.length} items…`);
  const coverDirectory = resolve(workDirectory, 'covers');
  mkdirSync(coverDirectory, { recursive: true });
  let found = 0;
  let missing = 0;
  let skipped = 0;
  let rateLimited = false;

  for (let start = 0; start < pending.length && !rateLimited; start += COVER_BATCH_SIZE) {
    const rows = [];
    const uploads = [];
    for (const itemId of pending.slice(start, start + COVER_BATCH_SIZE)) {
      try {
        const cover = await lookUpCover(itemId);
        if (cover) {
          const image = await fetch(`${GAMEYE_THUMBNAILS}${cover.file}`, {
            headers: { 'User-Agent': USER_AGENT },
          });
          if (!image.ok) throw new Error(`cover download returned ${image.status}`);
          const file = resolve(coverDirectory, String(itemId));
          writeFileSync(file, Buffer.from(await image.arrayBuffer()));
          uploads.push({ key: `covers/${itemId}`, file });
          rows.push(`(${itemId}, ${Number(cover.width)}, ${Number(cover.height)}, ${now})`);
          found++;
        } else {
          rows.push(`(${itemId}, NULL, NULL, ${now})`);
          missing++;
        }
      } catch (error) {
        if (error instanceof RateLimited) {
          rateLimited = true;
          break;
        }
        // No row is written, so the next sync tries this item again.
        console.warn(`  Skipped item ${itemId}: ${error.message}`);
        skipped++;
      }
      await sleep(LOOKUP_INTERVAL_MS);
    }

    if (uploads.length) {
      const manifest = resolve(workDirectory, 'covers.json');
      writeFileSync(manifest, JSON.stringify(uploads));
      run('npx', [
        'wrangler',
        'r2',
        'bulk',
        'put',
        COVER_BUCKET,
        '--filename',
        manifest,
        `--${options.target}`,
      ]);
    }
    // Rows are written only after their objects exist, so an interrupted sync resumes cleanly.
    if (rows.length) {
      d1Execute(options, [
        '--command',
        `INSERT OR REPLACE INTO covers (item_id, width, height, checked_at) VALUES ${rows.join(', ')};`,
      ]);
    }
    console.log(`  ${found + missing + skipped}/${pending.length}`);
  }
  console.log(
    `Covers: ${found} uploaded, ${missing} without art, ${skipped} skipped (retried next sync).`,
  );
  if (rateLimited) {
    console.log(
      `GAMEYE kept rate limiting, so the sync stopped early. Progress is saved; run \`npm run import:gameye -- --covers-only --${options.target}\` later to finish.`,
    );
  }
}

function sqlite(database, statement) {
  return run('sqlite3', [database, statement]).trim();
}

function makeD1Dump(database) {
  const dropStatements = [...COLLECTION_TABLES]
    .reverse()
    .map((table) => `DROP TABLE IF EXISTS ${table};`)
    .join('\n');

  const dumps = COLLECTION_TABLES.map((table) => run('sqlite3', [database, `.dump ${table}`]))
    .join('\n')
    .split('\n')
    .filter((line) => {
      const sql = line.trim().toUpperCase();
      return (
        sql !== 'BEGIN TRANSACTION;' &&
        sql !== 'COMMIT;' &&
        sql !== 'PRAGMA FOREIGN_KEYS=OFF;' &&
        !sql.startsWith('PRAGMA WRITABLE_SCHEMA')
      );
    })
    .join('\n');

  return [
    '-- Generated from a validated GAMEYE export. Do not edit by hand.',
    'PRAGMA foreign_keys = OFF;',
    dropStatements,
    dumps.trim(),
    'PRAGMA foreign_keys = ON;',
    '',
  ].join('\n\n');
}

function timestamp() {
  return new Date()
    .toISOString()
    .replaceAll(':', '-')
    .replace(/\.\d{3}Z$/, 'Z');
}

function importSnapshot(options, workDirectory) {
  const databasePath = resolve(workDirectory, 'ownership_database.db');
  console.log(`Checking ${basename(options.source)}…`);
  const archiveListing = run('unzip', ['-Z1', options.source]).split('\n');
  if (!archiveListing.includes('ownership_database.db')) {
    fail('the archive does not contain ownership_database.db');
  }

  const databaseFile = openSync(databasePath, 'w');
  try {
    run('unzip', ['-p', options.source, 'ownership_database.db'], {
      encoding: null,
      stdio: ['ignore', databaseFile, 'pipe'],
    });
  } finally {
    closeSync(databaseFile);
  }

  const integrity = sqlite(databasePath, 'PRAGMA quick_check;');
  if (integrity !== 'ok') fail(`SQLite integrity check returned: ${integrity}`);

  const tableNames = new Set(
    sqlite(databasePath, "SELECT name FROM sqlite_master WHERE type='table';").split('\n'),
  );
  const missingTables = COLLECTION_TABLES.filter((table) => !tableNames.has(table));
  if (missingTables.length) fail(`the export is missing tables: ${missingTables.join(', ')}`);

  const ownershipColumns = new Set(
    sqlite(databasePath, "SELECT name FROM pragma_table_info('ownership');").split('\n'),
  );
  const missingColumns = REQUIRED_OWNERSHIP_COLUMNS.filter(
    (column) => !ownershipColumns.has(column),
  );
  if (missingColumns.length) fail(`ownership is missing columns: ${missingColumns.join(', ')}`);

  const counts = Object.fromEntries(
    COLLECTION_TABLES.map((table) => [
      table,
      Number(sqlite(databasePath, `SELECT COUNT(*) FROM ${table};`)),
    ]),
  );
  if (!counts.ownership) fail('the export contains no collection items');

  const categorySummary = sqlite(
    databasePath,
    "SELECT 'games=' || SUM(category_id = 0) || ', consoles=' || SUM(category_id = 1) || ', accessories=' || SUM(category_id IN (2, 5)) FROM ownership;",
  );
  console.log(`Validated ${counts.ownership} items (${categorySummary}).`);

  const outputPath = options.output ?? resolve(workDirectory, 'gameye-import.sql');
  writeFileSync(outputPath, makeD1Dump(databasePath));
  if (!readFileSync(outputPath, 'utf8').includes('CREATE TABLE ownership')) {
    fail('the generated import did not contain the ownership schema');
  }

  if (options.prepareOnly) {
    const preparedPath = options.output ?? resolve(`gameye-import-${timestamp()}.sql`);
    if (!options.output) writeFileSync(preparedPath, readFileSync(outputPath));
    console.log(`Prepared ${preparedPath}`);
  } else if (options.target === 'remote') {
    const backupPath = resolve(`games-owned-backup-${timestamp()}.sql`);
    console.log(`Backing up remote D1 to ${basename(backupPath)}…`);
    run(
      'npx',
      [
        'wrangler',
        'd1',
        'export',
        options.database,
        '--remote',
        '--output',
        backupPath,
        '--skip-confirmation',
      ],
      { stdio: 'inherit' },
    );
  }

  if (!options.prepareOnly) {
    console.log(`Replacing collection tables in ${options.target} D1…`);
    run(
      'npx',
      [
        'wrangler',
        'd1',
        'execute',
        options.database,
        `--${options.target}`,
        '--file',
        outputPath,
        '--yes',
      ],
      { stdio: 'inherit' },
    );

    const verification = run('npx', [
      'wrangler',
      'd1',
      'execute',
      options.database,
      `--${options.target}`,
      '--command',
      'SELECT COUNT(*) AS imported_items FROM ownership;',
    ]);
    console.log(verification.trim());
    console.log(
      `Import complete: ${counts.ownership} source items loaded into ${options.target} D1.`,
    );
  }
}

const options = parseArguments(process.argv.slice(2));
const workDirectory = mkdtempSync(`${tmpdir()}/gameye-import-`);

try {
  if (!options.coversOnly) importSnapshot(options, workDirectory);
  if (!options.prepareOnly) await syncCovers(options, workDirectory);
} finally {
  rmSync(workDirectory, { recursive: true, force: true });
}
