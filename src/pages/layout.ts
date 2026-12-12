import { ARCHIVO_URL } from '../handlers/fonts';
import type { Category } from '../handlers/games';

export const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[char]!,
  );

const STYLES = `
@font-face{font-family:Archivo;src:url(${ARCHIVO_URL}) format("woff2");font-weight:400 800;font-stretch:62% 125%;font-display:swap}
:root{--bg:#19191b;--raise:#232326;--ink:#ecebe8;--soft:#9b9a93;--rule:#2e2e31;--plank:#3a3835;--plank-edge:#4d4a45;--label:#e6e3dc;--s:1;color-scheme:dark}
*{box-sizing:border-box}
html{background:var(--bg)}
body{margin:0;color:var(--ink);font:15px/1.4 Archivo,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
a{color:inherit}
button,input,select{font:inherit;color:inherit}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
[hidden]{display:none!important}

.top{background:var(--bg);border-bottom:1px solid var(--rule)}
.bar{display:flex;align-items:center;flex-wrap:wrap;gap:12px 28px;padding:14px 28px}
.brand{font-weight:800;font-stretch:70%;font-size:23px;line-height:1;letter-spacing:.02em;text-transform:uppercase;text-decoration:none}
.tabs{display:flex;gap:20px;margin:0;padding:0;list-style:none}
.tabs a{color:var(--soft);font-weight:600;text-decoration:none}
.tabs a:hover,.tabs a[aria-current]{color:var(--ink)}
.tabs span{margin-left:5px;font-weight:400;opacity:.7;font-variant-numeric:tabular-nums}
.search{margin-left:auto;width:300px;max-width:100%;height:36px;padding:0 12px;border:1px solid var(--rule);border-radius:6px;background:var(--raise)}
.search::placeholder{color:var(--soft)}
.controls{display:flex;align-items:center;gap:10px;padding:0 28px 12px}
.chips{display:flex;flex:1;gap:6px;min-width:0;overflow-x:auto;scrollbar-width:none;mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent)}
.chips::-webkit-scrollbar{display:none}
.chip{flex:none;height:32px;padding:0 11px;border:1px solid var(--rule);border-radius:6px;background:none;color:var(--soft);font-size:13px;white-space:nowrap;cursor:pointer}
.chip span{margin-left:4px;opacity:.7;font-variant-numeric:tabular-nums}
.chip:hover,.chip[aria-pressed=true]{color:var(--ink)}
.chip[aria-pressed=true]{border-color:var(--ink)}
.count{color:var(--soft);font-size:13px;white-space:nowrap;font-variant-numeric:tabular-nums}
.sort{height:32px;padding:0 8px;border:1px solid var(--rule);border-radius:6px;background:var(--raise);font-size:13px}
.seg{display:flex;flex:none;border:1px solid var(--rule);border-radius:6px;overflow:hidden}
.seg button{padding:6px 12px;border:0;background:none;color:var(--soft);font-size:13px;font-weight:600;cursor:pointer}
.seg button[aria-pressed=true]{background:var(--ink);color:var(--bg)}

/* Items stand on planks drawn every --row; each item and bookend is exactly one row tall. */
.shelf{--row:calc(240px * var(--s));--ph:calc(26px * var(--s));display:flex;flex-wrap:wrap;align-items:flex-end;align-content:flex-start;margin:0;padding:6px 28px 40px;
  background:repeating-linear-gradient(to bottom,transparent 0 calc(var(--row) - var(--ph)),var(--plank-edge) 0 calc(var(--row) - var(--ph) + 2px),var(--plank) 0 var(--row));background-origin:content-box;background-clip:content-box}
.shelf.hardware{--row:calc(198px * var(--s))}
.hardware .bookend>div{height:calc(150px * var(--s))}
.item{position:relative;flex:none;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start;height:var(--row);margin:0 calc(16px * var(--s)) 0 0;padding:0 0 var(--ph);border:0;background:none;text-align:left;text-decoration:none;cursor:pointer}
.face{display:block;height:calc(var(--h) * 1.05px * var(--s));border-radius:2px;box-shadow:0 6px 14px rgba(0,0,0,.45);transition:transform .12s}
.face>img{display:block;width:auto;height:100%;max-width:calc(300px * var(--s));object-fit:contain;object-position:bottom;border-radius:2px}
.item:hover .face,.item:focus-visible .face{transform:translateY(-4px)}
.blank{display:flex;flex-direction:column;justify-content:space-between;gap:8px;width:calc(var(--h) * .72px * var(--s));height:100%;padding:calc(10px * var(--s));border-top:3px solid color-mix(in oklab,var(--c) 55%,var(--raise));border-radius:2px;background:var(--raise)}
.blank span{color:var(--soft);font-size:calc(13px * var(--s));line-height:1.25;overflow:hidden}
.label{display:flex;align-items:center;justify-content:center;flex:none;padding:4px 6px;border-radius:3px;background:var(--label)}
.label img{display:block;width:100%;height:calc(18px * var(--s));object-fit:contain}
.tag{position:absolute;right:0;bottom:calc(5px * var(--s));left:0;color:#d5d2cb;font-size:calc(11.5px * var(--s));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spine{display:none}
.bookend{flex:none;display:flex;align-items:flex-end;height:var(--row);padding:0 calc(14px * var(--s)) var(--ph) calc(6px * var(--s))}
.bookend>div{display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:8px;width:calc(54px * var(--s));height:calc(176px * var(--s));padding:calc(8px * var(--s)) 5px;border-radius:3px 3px 0 0;background:var(--label);color:#1d1d1f}
.bookend img{display:block;width:100%;height:calc(30px * var(--s));object-fit:contain}
.bookend b{flex:1;min-height:0;writing-mode:vertical-rl;transform:rotate(180deg);font-size:calc(14px * var(--s));font-weight:700;font-stretch:72%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bookend span{font-weight:800;font-stretch:70%;font-size:calc(18px * var(--s));font-variant-numeric:tabular-nums}

html[data-view=spines] .can-spine{--row:calc(214px * var(--s));--ph:calc(12px * var(--s))}
html[data-view=spines] .can-spine .item{margin:0 1px}
html[data-view=spines] .can-spine .face,html[data-view=spines] .can-spine .tag{display:none}
html[data-view=spines] .can-spine .spine{display:flex;flex-direction:column;align-items:center;width:calc((16px + var(--t) * .8px) * var(--s));height:calc(var(--h) * 1px * var(--s));border-radius:2px 2px 0 0;background:color-mix(in oklab,var(--c) 26%,#1d1d1f);box-shadow:inset 1px 0 0 rgba(255,255,255,.06),inset -1px 0 0 rgba(0,0,0,.45);overflow:hidden;transition:transform .12s}
.spine::before{content:"";flex:none;width:100%;height:calc(14px * var(--s));background:color-mix(in oklab,var(--c) 75%,#1d1d1f)}
.spine b{flex:1;min-height:0;padding:8px 0;writing-mode:vertical-rl;font-size:calc(13px * var(--s));font-weight:700;font-stretch:68%;line-height:1;letter-spacing:.03em;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spine i{padding-bottom:5px;font-size:10px;font-style:normal}
.item:hover .spine,.item:focus-visible .spine{transform:translateY(-8px)}

.empty{padding:60px 28px;color:var(--soft);text-align:center}
.empty button{margin-left:6px;padding:0;border:0;background:none;color:var(--ink);text-decoration:underline;cursor:pointer}

dialog{width:min(720px,calc(100% - 24px));max-height:calc(100% - 24px);padding:0;border:1px solid var(--rule);border-radius:8px;background:var(--raise);color:var(--ink)}
dialog::backdrop{background:rgba(0,0,0,.65)}
.detail{display:grid;grid-template-columns:minmax(0,240px) 1fr;gap:24px;padding:24px}
.detail-art img{display:block;width:100%;height:auto;border-radius:3px;box-shadow:0 8px 20px rgba(0,0,0,.5)}
.detail-art .blank{width:100%;height:auto;aspect-ratio:5/7}
.detail .label{display:inline-flex;width:110px}
.detail h2{margin:12px 0 16px;font-size:28px;font-weight:800;font-stretch:80%;line-height:1.05}
.detail dl{display:grid;grid-template-columns:auto 1fr;gap:6px 18px;margin:0;font-size:14px}
.detail dt{color:var(--soft)}
.detail dd{margin:0}
.detail .note{margin:16px 0 0;color:var(--soft);font-size:14px}
.detail .price{display:inline-block;margin-top:18px;font-weight:600}
.close{position:absolute;top:8px;right:12px;padding:4px;border:0;background:none;color:var(--soft);font-size:24px;line-height:1;cursor:pointer}

.intro{margin:0;padding:22px 28px 0;color:var(--soft);max-width:70ch}
.home-head{display:flex;align-items:baseline;gap:12px;padding:22px 28px 0}
.home-head h2{margin:0;font-size:26px;font-weight:800;font-stretch:70%;text-transform:uppercase}
.home-head span{color:var(--soft);font-variant-numeric:tabular-nums}
.home-head a{margin-left:auto;color:var(--soft);font-size:14px}
.home-head a:hover{color:var(--ink)}
.shelf.row{flex-wrap:nowrap;overflow:hidden;padding-bottom:8px;mask-image:linear-gradient(90deg,#000 calc(100% - 80px),transparent)}
.foot{display:flex;justify-content:space-between;gap:12px;padding:20px 28px 40px;border-top:1px solid var(--rule);color:var(--soft);font-size:13px}

@media (min-width:761px){.top{position:sticky;top:0;z-index:5}}
@media (max-width:760px){
  :root{--s:.72}
  .bar{gap:10px 20px;padding:12px 16px}
  .search{order:1;width:100%;margin-left:0}
  .controls{flex-wrap:wrap;padding:0 16px 12px}
  .chips{flex-basis:100%}
  .seg button{padding:6px 9px}
  .shelf{padding:14px 16px 32px}
  .intro,.home-head{padding-right:16px;padding-left:16px}
  .foot{flex-direction:column;padding:20px 16px 32px}
  .detail{grid-template-columns:1fr;gap:16px;padding:20px}
  .detail-art{max-width:180px}
}
@media (prefers-reduced-motion:reduce){.face,.spine{transition:none}}
`;

// Runs before first paint so a remembered spine view doesn't flash face-out.
const VIEW_BOOTSTRAP = `try{var v=new URLSearchParams(location.search).get('view')||localStorage.getItem('view')}catch(e){}document.documentElement.dataset.view=v==='spines'?'spines':'faces'`;

const NAV: Array<[Category, string]> = [
  ['games', 'Games'],
  ['consoles', 'Consoles'],
  ['accessories', 'Accessories'],
];

export function renderDocument(options: {
  title: string;
  description: string;
  active?: Category;
  counts: Record<Category, number>;
  /** Extra header content after the navigation, e.g. the search field. */
  headerExtra?: string;
  /** Second header row, e.g. platform chips and view controls. */
  controls?: string;
  body: string;
}): string {
  const { title, description, active, counts, headerExtra = '', controls = '', body } = options;
  const tabs = NAV.map(
    ([category, label]) =>
      `<li><a href="/${category}"${category === active ? ' aria-current="page"' : ''}>${label}<span>${counts[category]}</span></a></li>`,
  ).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="${escapeHtml(description)}">
<meta name="theme-color" content="#19191b">
<title>${escapeHtml(title)}</title>
<link rel="preload" href="${ARCHIVO_URL}" as="font" type="font/woff2" crossorigin>
<script>${VIEW_BOOTSTRAP}</script>
<style>${STYLES}</style>
</head>
<body>
<header class="top">
<div class="bar"><a class="brand" href="/">Braxton's Shelf</a><nav aria-label="Collection"><ul class="tabs">${tabs}</ul></nav>${headerExtra}</div>
${controls}
</header>
${body}
<footer class="foot"><span>Collection data exported from GAMEYE.</span><a href="https://github.com/bjschafer/game-collection">Source on GitHub</a></footer>
</body>
</html>`;
}
