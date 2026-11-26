import { marked } from 'marked';

// Markdown notes in this folder render in place. HTML pages in pages/ load in an iframe,
// so their own styles, MathJax and Mermaid keep working untouched.
const notes = import.meta.glob('./*.md', { query: '?raw', import: 'default', eager: true });

const routes = {};
for (const [path, text] of Object.entries(notes)) {
  const slug = path.slice(2, -3);
  routes[slug] = { title: text.match(/^# (.+)$/m)?.[1] ?? slug, kind: 'Note', text };
}
for (const p of __PAGES__) routes[p.slug] = { title: p.title, kind: 'Page' };

const nav = document.querySelector('nav');
const view = document.querySelector('#view');

nav.innerHTML = Object.entries(routes)
  .sort(([, a], [, b]) => a.title.localeCompare(b.title))
  .map(([slug, r]) => `<a href="#/${slug}" data-slug="${slug}"><small>${r.kind}</small>${r.title}</a>`)
  .join('');

function render() {
  const slug = location.hash.slice(2);
  const r = routes[slug];
  for (const a of nav.querySelectorAll('a')) a.classList.toggle('on', a.dataset.slug === slug);
  document.querySelector('#copy').hidden = !r;
  if (!r) {
    view.innerHTML = '<article><h1>JEV research</h1><p>Pick a note or page on the left.</p></article>';
  } else if (r.text) {
    view.innerHTML = `<article>${marked.parse(r.text)}</article>`;
    for (const a of view.querySelectorAll('a[href^="http"]')) a.target = '_blank';
  } else {
    view.innerHTML = `<iframe src="pages/${slug}.html" title="${r.title}"></iframe>`;
    const frame = view.querySelector('iframe');
    frame.addEventListener('load', () => hookCopy(frame.contentDocument));
  }
  document.title = r ? `${r.title} · JEV research` : 'JEV research';
  view.scrollTop = 0;
}

addEventListener('hashchange', render);
render();

// Copying for docs. Both the "Copy for docs" button and a normal mouse selection + Ctrl/Cmd+C
// produce HTML that Google Docs, Word, Notion or Confluence can paste:
// - formulas (MathJax) and charts (Mermaid) become PNG images, since docs tools cannot run either;
// - links inside the app (#r1, routes) become plain text, so nothing points at localhost;
// - styles and scripts are dropped.
// A copy event must fill the clipboard synchronously, so images are drawn ahead of time
// (on page load and when a selection starts) and cached.
const PICK = 'svg:not(svg svg)'; // every top-level SVG: formulas, Mermaid charts, hand-drawn diagrams
const cache = new WeakMap(); // live <svg> -> Promise while drawing, then <img> (or null on failure)

async function svgToImg(svg) {
  const { width, height } = svg.getBoundingClientRect();
  const copy = svg.cloneNode(true);
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', width);
  copy.setAttribute('height', height);
  copy.style.color = '#000';
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width * 2); // 2x so it stays sharp when zoomed
  canvas.height = Math.ceil(height * 2);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const out = document.createElement('img');
  out.src = canvas.toDataURL('image/png');
  out.width = Math.round(width);
  out.height = Math.round(height);
  out.style.verticalAlign = 'middle';
  return out;
}

function prepare(doc) {
  return Promise.all([...doc.querySelectorAll(PICK)].map((svg, i) => {
    if (!cache.has(svg)) {
      svg.dataset.copyId = i;
      cache.set(svg, svgToImg(svg).catch(() => null).then((img) => (cache.set(svg, img), img)));
    }
    return cache.get(svg);
  }));
}

// Clean copied nodes in `box` (a detached <div> from `doc`) and return the HTML.
function clean(box, doc) {
  for (const svg of box.querySelectorAll('svg[data-copy-id]')) {
    const live = doc.querySelector(`svg[data-copy-id="${svg.dataset.copyId}"]`);
    const img = cache.get(live);
    const target = svg.closest('mjx-container, pre.mermaid') ?? svg;
    const alt = live?.closest('mjx-container')?.querySelector('mjx-assistive-mml')?.textContent
      ?? (live?.closest('pre.mermaid') ? 'Flowchart' : '');
    if (img instanceof HTMLImageElement) target.replaceWith(Object.assign(img.cloneNode(), { alt }));
    else target.replaceWith(alt);
  }
  for (const el of box.querySelectorAll('script, style, mjx-assistive-mml, svg')) el.remove(); // leftover partial svgs
  for (const a of box.querySelectorAll('a[href]')) {
    if (!/^https?:/.test(a.getAttribute('href'))) a.replaceWith(...a.childNodes);
  }
  return box.innerHTML;
}

function hookCopy(doc) {
  doc.addEventListener('selectstart', () => prepare(doc));
  setTimeout(() => prepare(doc), 2000); // after MathJax and Mermaid have drawn
  doc.addEventListener('copy', (e) => {
    const sel = doc.getSelection();
    if (!sel.rangeCount || sel.isCollapsed) return;
    const box = doc.createElement('div');
    for (let i = 0; i < sel.rangeCount; i++) box.append(sel.getRangeAt(i).cloneContents());
    e.clipboardData.setData('text/html', clean(box, doc));
    e.clipboardData.setData('text/plain', sel.toString());
    e.preventDefault();
  });
}
hookCopy(document); // Markdown notes render in this document

async function docsHtml() {
  const frame = view.querySelector('iframe');
  const doc = frame?.contentDocument ?? document;
  const main = frame ? doc.querySelector('main') : view.querySelector('article');
  await prepare(doc);
  const box = doc.createElement('div');
  box.append(...main.cloneNode(true).childNodes);
  return { html: clean(box, doc), text: main.innerText };
}

const copyBtn = document.querySelector('#copy');
copyBtn.addEventListener('click', async () => {
  const doc = docsHtml(); // ClipboardItem takes promises, so Safari keeps the click's permission
  try {
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': doc.then((d) => new Blob([d.html], { type: 'text/html' })),
      'text/plain': doc.then((d) => new Blob([d.text], { type: 'text/plain' })),
    })]);
    copyBtn.textContent = 'Copied. Paste into your doc';
  } catch (e) {
    copyBtn.textContent = 'Copy failed: ' + e.message;
  }
  setTimeout(() => (copyBtn.textContent = 'Copy for docs'), 2500);
});
