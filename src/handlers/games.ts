import { Environment, OwnershipRecord, OwnershipRecordWithPlatform } from '../types/database';
import {
  getPlatformName,
  getShortPlatformName,
  getPlatformIcon,
  getAllPlatforms,
} from '../utils/platforms';
import { getCountryName, getCountryFlag } from '../utils/countries';
import { getVgpcUrl } from '../utils/vgpc';

export type Category = 'games' | 'consoles' | 'accessories';

const CATEGORY_IDS: Record<Category, string> = {
  games: '0',
  consoles: '1',
  accessories: '2, 5',
};

interface OwnershipRowWithCover extends OwnershipRecord {
  cover_width: number | null;
  cover_height: number | null;
  cover_checked_at: number | null;
}

// `covers` is maintained by the import script and survives collection re-imports.
const SELECT_WITH_COVER = `
  SELECT o.*, c.width AS cover_width, c.height AS cover_height, c.checked_at AS cover_checked_at
  FROM ownership o LEFT JOIN covers c ON c.item_id = o.item_id`;

function withPlatform(row: OwnershipRowWithCover): OwnershipRecordWithPlatform {
  const { cover_checked_at, ...record } = row;
  return {
    ...record,
    platform_name: getPlatformName(row.platform_id),
    platform_name_short: getShortPlatformName(row.platform_id),
    platform_icon: getPlatformIcon(row.platform_id),
    country_name: getCountryName(row.country_id),
    country_flag: getCountryFlag(row.country_id),
    vgpc_url: getVgpcUrl(row.title, row.platform_id),
    // checked_at changes whenever the import re-uploads, so it busts the immutable cover cache.
    cover_url: row.cover_width ? `/covers/${row.item_id}?v=${cover_checked_at}` : null,
  };
}

export async function listItems(
  env: Environment,
  category: Category,
): Promise<OwnershipRecordWithPlatform[]> {
  const result = await env.DB.prepare(
    `${SELECT_WITH_COVER} WHERE o.category_id IN (${CATEGORY_IDS[category]}) ORDER BY o.title ASC`,
  ).all<OwnershipRowWithCover>();
  return result.results.map(withPlatform);
}

export async function countItems(env: Environment): Promise<Record<Category, number>> {
  const row = await env.DB.prepare(
    `SELECT SUM(category_id = 0) AS games, SUM(category_id = 1) AS consoles,
      SUM(category_id IN (2, 5)) AS accessories FROM ownership`,
  ).first<Record<Category, number | null>>();
  return {
    games: row?.games ?? 0,
    consoles: row?.consoles ?? 0,
    accessories: row?.accessories ?? 0,
  };
}

function jsonError(message: string, error: unknown, status = 500): Response {
  console.error(message, error);
  return Response.json(
    { error: message, details: error instanceof Error ? error.message : 'Unknown error' },
    { status },
  );
}

export async function getCategory(env: Environment, category: Category): Promise<Response> {
  try {
    return Response.json(await listItems(env, category));
  } catch (error) {
    return jsonError(`Failed to fetch ${category}`, error);
  }
}

export async function getGameById(env: Environment, id: string): Promise<Response> {
  try {
    const result = await env.DB.prepare(`${SELECT_WITH_COVER} WHERE o.id = ?`)
      .bind(id)
      .first<OwnershipRowWithCover>();

    if (!result) {
      return Response.json({ error: 'Item not found' }, { status: 404 });
    }
    return Response.json(withPlatform(result));
  } catch (error) {
    return jsonError('Failed to fetch item', error);
  }
}

export async function getPlatforms(): Promise<Response> {
  return Response.json(getAllPlatforms());
}
