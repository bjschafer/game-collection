import type { OwnershipRecordWithPlatform } from '../types/database';
import { getPackaging } from '../utils/platforms';
import { escapeHtml } from './layout';

/** Hardware photos have no packaging size to follow, so they share one height (mm). */
const HARDWARE_HEIGHT = 150;
const US_COUNTRY_ID = 1;

export interface PlatformGroup {
  id: number;
  name: string;
  short: string;
  icon: string;
  items: Array<{ item: OwnershipRecordWithPlatform; index: number }>;
}

/** Largest platform first, like the biggest section of a real shelf; titles A–Z within. */
export function groupByPlatform(items: OwnershipRecordWithPlatform[]): PlatformGroup[] {
  const groups = new Map<number, PlatformGroup>();
  items.forEach((item, index) => {
    let group = groups.get(item.platform_id);
    if (!group) {
      group = {
        id: item.platform_id,
        name: item.platform_name,
        short: item.platform_name_short,
        icon: item.platform_icon,
        items: [],
      };
      groups.set(item.platform_id, group);
    }
    group.items.push({ item, index });
  });
  return [...groups.values()].sort(
    (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name),
  );
}

export function renderItem(
  item: OwnershipRecordWithPlatform,
  options: { index?: number; href?: string; hardware?: boolean },
): string {
  const packaging = getPackaging(item.platform_id);
  const height = options.hardware ? HARDWARE_HEIGHT : packaging.height;
  const style = `--c:${packaging.color};--h:${height};--t:${packaging.thickness}`;
  const title = escapeHtml(item.title);
  const face = item.cover_url
    ? `<img src="${escapeHtml(item.cover_url)}&amp;w=320" width="${item.cover_width}" height="${item.cover_height}" alt="" loading="lazy" decoding="async">`
    : `<span class="blank"><span class="label"><img src="${escapeHtml(item.platform_icon)}" alt=""></span><span>${title}</span></span>`;
  const flag = item.country_id !== US_COUNTRY_ID ? `<i>${escapeHtml(item.country_flag)}</i>` : '';
  const inner = `<span class="face">${face}</span><span class="spine" aria-hidden="true"><b>${title}</b>${flag}</span><span class="tag" aria-hidden="true">${title}</span>`;
  const label = `${title}, ${escapeHtml(item.platform_name)}`;

  return options.href
    ? `<a class="item" href="${escapeHtml(options.href)}" style="${style}" aria-label="${label}" title="${title}">${inner}</a>`
    : `<button class="item" type="button" data-i="${options.index}" style="${style}" aria-label="${label}" title="${title}">${inner}</button>`;
}

function renderBookend(group: PlatformGroup): string {
  return `<div class="bookend" data-p="${group.id}" aria-hidden="true"><div><img src="${escapeHtml(group.icon)}" alt=""><b>${escapeHtml(group.short)}</b><span>${group.items.length}</span></div></div>`;
}

export function renderShelfControls(
  groups: PlatformGroup[],
  total: number,
  noun: string,
  spines: boolean,
): string {
  const chips = groups
    .map(
      (group) =>
        `<button class="chip" type="button" data-p="${group.id}" aria-pressed="false">${escapeHtml(group.short)}<span>${group.items.length}</span></button>`,
    )
    .join('');
  const viewToggle = spines
    ? `<div class="seg" role="group" aria-label="Shelf view"><button type="button" data-view-button="faces">Face-out</button><button type="button" data-view-button="spines">Spine-out</button></div>`
    : '';

  return `<div class="controls">
<div class="chips" role="group" aria-label="Platform"><button class="chip" type="button" data-p="" aria-pressed="true">All<span>${total}</span></button>${chips}</div>
<span class="count" id="count" aria-live="polite">${total} ${noun}</span>
<select class="sort" id="sort" aria-label="Order"><option value="platform">By platform</option><option value="title">Title A–Z</option><option value="added">Recently added</option></select>
${viewToggle}
</div>`;
}

/** Data the client needs for filtering, sorting and the detail dialog, indexed by data-i. */
function shelfData(items: OwnershipRecordWithPlatform[]): string {
  const data = items.map((item) => ({
    t: item.title,
    p: item.platform_id,
    pn: item.platform_name,
    pi: item.platform_icon,
    r: `${item.country_flag} ${item.country_name}`,
    a: item.created_at,
    n: item.note?.trim() || null,
    q: item.item_quality,
    v: item.vgpc_url,
    c: item.cover_url,
  }));
  // Inside <script>, only "<" can end the element early; JSON allows it escaped.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export function renderShelf(options: {
  items: OwnershipRecordWithPlatform[];
  groups: PlatformGroup[];
  noun: string;
  spines: boolean;
  hardware: boolean;
}): string {
  const { items, groups, noun, spines, hardware } = options;
  const shelf = groups
    .map(
      (group) =>
        renderBookend(group) +
        group.items.map(({ item, index }) => renderItem(item, { index, hardware })).join(''),
    )
    .join('');

  return `<main>
<div class="shelf${spines ? ' can-spine' : ''}${hardware ? ' hardware' : ''}" id="shelf" data-noun="${escapeHtml(noun)}" data-default-sort="${hardware ? 'title' : 'platform'}">${shelf}</div>
<p class="empty" id="empty" hidden>Nothing on the shelf matches.<button type="button" id="clear">Clear filters</button></p>
</main>
<dialog id="detail" aria-labelledby="detail-title">
<form method="dialog"><button class="close" aria-label="Close">×</button></form>
<div class="detail"><div class="detail-art" id="detail-art"></div><div>
<span class="label"><img id="detail-logo" src="" alt=""></span>
<h2 id="detail-title"></h2>
<dl id="detail-facts"></dl>
<p class="note" id="detail-note"></p>
<a class="price" id="detail-price" href="" target="_blank" rel="noopener noreferrer">Price guide ↗</a>
</div></div>
</dialog>
<script type="application/json" id="shelf-data">${shelfData(items)}</script>
<script>${SHELF_SCRIPT}</script>`;
}

const SHELF_SCRIPT = `(() => {
  const shelf = document.getElementById('shelf');
  const data = JSON.parse(document.getElementById('shelf-data').textContent);
  const items = [...shelf.querySelectorAll('.item')];
  const platformOrder = [...shelf.children];
  const bookends = [...shelf.querySelectorAll('.bookend')];
  const search = document.getElementById('search');
  const sort = document.getElementById('sort');
  const chips = [...document.querySelectorAll('.chip')];
  const viewButtons = [...document.querySelectorAll('[data-view-button]')];
  const noun = shelf.dataset.noun;
  const params = new URLSearchParams(location.search);
  const state = {
    q: params.get('q') || '',
    platform: params.get('platform') || '',
    sort: ['platform', 'title', 'added'].includes(params.get('sort')) ? params.get('sort') : shelf.dataset.defaultSort,
  };
  search.value = state.q;
  sort.value = state.sort;

  function apply() {
    const q = state.q.trim().toLocaleLowerCase();
    const visiblePlatforms = new Set();
    let shown = 0;
    for (const el of items) {
      const d = data[el.dataset.i];
      const match = (!state.platform || String(d.p) === state.platform) &&
        (!q || d.t.toLocaleLowerCase().includes(q));
      el.hidden = !match;
      if (match) { shown++; visiblePlatforms.add(String(d.p)); }
    }
    if (state.sort === 'platform') {
      shelf.replaceChildren(...platformOrder);
      for (const b of bookends) b.hidden = !visiblePlatforms.has(b.dataset.p);
    } else {
      const byTitle = (a, b) => data[a.dataset.i].t.localeCompare(data[b.dataset.i].t);
      const byAdded = (a, b) => data[b.dataset.i].a - data[a.dataset.i].a;
      shelf.replaceChildren(...items.slice().sort(state.sort === 'added' ? byAdded : byTitle));
    }
    document.getElementById('count').textContent =
      (shown === items.length ? '' : shown + ' of ') + items.length + ' ' + noun;
    document.getElementById('empty').hidden = shown > 0;
    for (const c of chips) c.setAttribute('aria-pressed', String(c.dataset.p === state.platform));
    const view = document.documentElement.dataset.view;
    for (const b of viewButtons) b.setAttribute('aria-pressed', String(b.dataset.viewButton === view));

    const next = new URLSearchParams();
    if (state.q) next.set('q', state.q);
    if (state.platform) next.set('platform', state.platform);
    if (state.sort !== shelf.dataset.defaultSort) next.set('sort', state.sort);
    if (viewButtons.length && view === 'spines') next.set('view', view);
    const query = next.toString();
    history.replaceState(null, '', query ? '?' + query : location.pathname);
  }

  search.addEventListener('input', () => { state.q = search.value; apply(); });
  search.addEventListener('keydown', e => {
    if (e.key === 'Escape' && search.value) { search.value = ''; state.q = ''; apply(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !e.target.closest('input, select, textarea, dialog')) {
      e.preventDefault();
      search.focus();
    }
  });
  sort.addEventListener('change', () => { state.sort = sort.value; apply(); });
  for (const c of chips) {
    c.addEventListener('click', () => {
      state.platform = state.platform === c.dataset.p ? '' : c.dataset.p;
      apply();
    });
  }
  for (const b of viewButtons) {
    b.addEventListener('click', () => {
      document.documentElement.dataset.view = b.dataset.viewButton;
      try { localStorage.setItem('view', b.dataset.viewButton); } catch {}
      apply();
    });
  }
  document.getElementById('clear').addEventListener('click', () => {
    state.q = ''; state.platform = ''; search.value = '';
    apply();
  });

  const dialog = document.getElementById('detail');
  const art = document.getElementById('detail-art');
  const facts = document.getElementById('detail-facts');
  const fact = (label, value) => {
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = label;
    dd.textContent = value;
    facts.append(dt, dd);
  };
  shelf.addEventListener('click', e => {
    const el = e.target.closest('.item');
    if (!el) return;
    const d = data[el.dataset.i];
    if (d.c) {
      const img = document.createElement('img');
      img.src = d.c + '&w=480';
      img.alt = d.t + ' cover';
      art.replaceChildren(img);
    } else {
      art.replaceChildren(el.querySelector('.blank').cloneNode(true));
      art.style.setProperty('--c', el.style.getPropertyValue('--c'));
    }
    const logo = document.getElementById('detail-logo');
    logo.src = d.pi;
    logo.alt = d.pn;
    document.getElementById('detail-title').textContent = d.t;
    facts.replaceChildren();
    fact('Platform', d.pn);
    fact('Region', d.r);
    if (d.q) fact('Condition', Math.round(d.q * 100) + '%');
    fact('Added', new Date(d.a * 1000).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));
    const note = document.getElementById('detail-note');
    note.textContent = d.n || '';
    note.hidden = !d.n;
    const price = document.getElementById('detail-price');
    price.hidden = !d.v;
    if (d.v) price.href = d.v;
    dialog.showModal();
  });
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  apply();
})();`;
