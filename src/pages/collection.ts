import { Category, countItems, listItems } from '../handlers/games';
import type { Environment } from '../types/database';
import { renderDocument } from './layout';
import { groupByPlatform, renderShelf, renderShelfControls } from './shelf';

const PAGES: Record<Category, { title: string; noun: string; description: string }> = {
  games: {
    title: 'Games',
    noun: 'games',
    description: "Every game on Braxton's shelf, by platform.",
  },
  consoles: {
    title: 'Consoles',
    noun: 'consoles',
    description: "The consoles and handhelds on Braxton's shelf.",
  },
  accessories: {
    title: 'Accessories',
    noun: 'accessories',
    description: "Controllers, adapters and other accessories on Braxton's shelf.",
  },
};

export async function getCollectionPage(env: Environment, category: Category): Promise<string> {
  const [items, counts] = await Promise.all([listItems(env, category), countItems(env)]);
  const page = PAGES[category];
  const groups = groupByPlatform(items);
  // Spines only make sense for boxed software; hardware photos stay face-out.
  const spines = category === 'games';

  return renderDocument({
    title: `${page.title} · Braxton's Shelf`,
    description: page.description,
    active: category,
    counts,
    headerExtra: `<input class="search" id="search" type="search" placeholder="Find ${page.noun}  ( / )" aria-label="Find ${page.noun}" autocomplete="off">`,
    controls: renderShelfControls(groups, items.length, page.noun, spines),
    body: renderShelf({ items, groups, noun: page.noun, spines, hardware: !spines }),
  });
}
