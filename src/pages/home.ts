import { Category, listItems } from '../handlers/games';
import type { Environment } from '../types/database';
import { escapeHtml, renderDocument } from './layout';
import { renderItem } from './shelf';

const RECENT_COUNT = 16;

const SECTIONS: Array<[Category, string]> = [
  ['games', 'Games'],
  ['consoles', 'Consoles'],
  ['accessories', 'Accessories'],
];

export async function getHomePage(env: Environment): Promise<string> {
  const lists = await Promise.all(SECTIONS.map(([category]) => listItems(env, category)));
  const counts = {
    games: lists[0].length,
    consoles: lists[1].length,
    accessories: lists[2].length,
  };

  const sections = SECTIONS.map(([category, label], i) => {
    const recent = lists[i].sort((a, b) => b.created_at - a.created_at).slice(0, RECENT_COUNT);
    const shelf = recent
      .map((item) =>
        renderItem(item, {
          href: `/${category}?q=${encodeURIComponent(item.title)}`,
          hardware: category !== 'games',
        }),
      )
      .join('');
    return `<section aria-labelledby="home-${category}">
<div class="home-head"><h2 id="home-${category}">${label}</h2><span>${counts[category]}</span><a href="/${category}">Whole shelf →</a></div>
<div class="shelf row${category === 'games' ? '' : ' hardware'}">${shelf}</div>
</section>`;
  }).join('');

  const total = `${counts.games} games, ${counts.consoles} consoles and ${counts.accessories} accessories`;
  return renderDocument({
    title: "Braxton's Shelf",
    description: `Braxton's game collection: ${total}.`,
    counts,
    body: `<main><p class="intro">${escapeHtml(total)}, most recent additions first.</p>${sections}</main>`,
  });
}
