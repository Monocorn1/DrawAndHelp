// Reads a Draw Steel hero sheet made by Forge Steel. Its PDF holds only pictures, so the
// text is recognized (Tesseract) and the little symbols are found by their shape.
// Runs in a worker, see sheet-worker.js. Sizes are in pixels of a picture 3.125 times the
// size of the page on screen: the 300 dots per inch of Forge Steel's usual PDF.
'use strict';

const DARK = 200, PAPER = 250;

/* ---------- shapes: every group of touching pixels that pass a test ---------- */
function shapes(img, from, to, box = { x: 0, y: 0, w: img.w, h: img.h }) {
  const { w: W, g } = img, parent = [], runs = [];
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  let prev = [];
  for (let y = box.y; y < box.y + box.h; y++) {
    const row = [];
    let k = 0;
    for (let x = box.x, end = box.x + box.w; x < end; x++) {
      let v = g[y * W + x];
      if (v < from || v >= to) continue;
      const x0 = x;
      while (x < end && (v = g[y * W + x]) >= from && v < to) x++;
      const id = parent.length;
      parent.push(id);
      const run = { x0, x1: x, y, id };
      while (k < prev.length && prev[k].x1 < x0) k++;
      for (let j = k; j < prev.length && prev[j].x0 <= x; j++) parent[find(id)] = find(prev[j].id);
      row.push(run);
      runs.push(run);
    }
    prev = row;
  }
  const out = new Map();
  for (const r of runs) {
    const id = find(r.id), s = out.get(id);
    if (!s) out.set(id, { x: r.x0, y: r.y, x1: r.x1, y1: r.y + 1, area: r.x1 - r.x0, runs: [r] });
    else { s.x = Math.min(s.x, r.x0); s.x1 = Math.max(s.x1, r.x1); s.y1 = r.y + 1; s.area += r.x1 - r.x0; s.runs.push(r); }
  }
  return [...out.values()].map(s => ({ ...s, w: s.x1 - s.x, h: s.y1 - s.y }));
}
const inside = (a, b, pad = 0) => a.x >= b.x - pad && a.y >= b.y - pad && a.x + a.w <= b.x + b.w + pad && a.y + a.h <= b.y + b.h + pad;
const wipe = (img, s) => { for (const r of s.runs) img.g.fill(255, r.y * img.w + Math.max(0, r.x0 - 1), r.y * img.w + r.x1 + 1); };
const wipeBox = (img, b) => { for (let y = Math.max(0, b.y); y < Math.min(img.h, b.y + b.h); y++) img.g.fill(255, y * img.w + Math.max(0, b.x), y * img.w + Math.min(img.w, b.x + b.w)); };
const near = (a, b, d) => Math.abs(a - b) <= d;

/* ---------- a page: its cards, its symbols, and a copy with only text left ---------- */
function preparePage(img) {
  const light = shapes(img, PAPER, 256).filter(s => s.w > 380 && s.h > 90 && s.area > 25000);
  const cards = light.filter(a => !light.some(b => b !== a && inside(a, b) && b.w * b.h > a.w * a.h))
    .map(({ x, y, w, h }) => ({ x, y, w, h })).filter(c => c.w < img.w * .999 || c.h < img.h * .6);
  const clean = { w: img.w, h: img.h, g: img.g.slice() };
  const page = { img, clean, cards, diamonds: [], tiers: [], tags: [], lines: [], frames: [], rings: [] };
  // pale boxes behind a chosen word, such as a skill
  page.chips = shapes(img, 232, 249).filter(s => s.h >= 32 && s.h <= 60 && s.w >= 36 && s.w < 900 && s.area > s.w * s.h * .35 && s.x > 20)
    .map(({ x, y, w, h }) => ({ x, y, w, h }));
  const all = shapes(img, 0, DARK), blobs = [];
  for (const s of all) {
    const fill = s.area / (s.w * s.h);
    if (near(s.w, 30, 3) && near(s.h, 29, 3) && (near(fill, .24, .07) || near(fill, .52, .05)) && diamond(img, s)) { page.diamonds.push({ x: s.x, y: s.y, w: s.w, h: s.h, on: fill > .4 }); wipe(clean, s); }
    else if (s.w >= 62 && s.w <= 84 && near(s.h, 32, 4) && fill < .3) { page.tiers.push(s); wipeBox(clean, s); }
    else if (s.w >= 50 && s.w <= 130 && near(s.h, 30, 4) && fill > .62) { page.tags.push(s); wipeBox(clean, s); }
    else if (s.w > 150 || s.h > 75 || (s.h <= 5 && s.w >= 46) || (s.w <= 5 && s.h >= 42) || (s.w > 90 && s.h > 50)) {
      (s.h <= 45 ? page.lines : page.frames).push(s);
      const long = s.runs.filter(r => r.x1 - r.x0 >= 46), rows = new Set(long.map(r => r.y)).size;
      wipe(clean, rows && rows <= 4 && s.h > 5 && s.h <= 60 ? { runs: long } : s);
    }
    else if (near(s.w, 32, 5) && near(s.h, 33, 5) && fill > .25 && round(img, s)) page.rings.push(s);
    else if (s.w >= 6 && s.w <= 15 && near(s.w, s.h, 2) && fill > .68) blobs.push(s);
  }
  page.small = all;
  page.blobs = blobs;
  page.bullets = [];
  return page;
}
// a diamond has its points in the middle of each side
function diamond(img, s) {
  const mid = s.x + s.w / 2, top = s.runs[0], bottom = s.runs[s.runs.length - 1];
  return Math.abs((top.x0 + top.x1) / 2 - mid) < 4 && Math.abs((bottom.x0 + bottom.x1) / 2 - mid) < 4 && top.x1 - top.x0 < 10 && bottom.x1 - bottom.x0 < 10;
}
const round = (img, s) => { const g = (x, y) => img.g[y * img.w + x]; return g(s.x + 1, s.y1 - 2) > 200 && g(s.x1 - 2, s.y1 - 2) > 200; };

/* ---------- text ---------- */
class Reader {
  constructor(ocr) { this.ocr = ocr; }
  open(img) { this.page = preparePage(img); return this.page; }
  // Bullets sit left of a line, at half its height; taken out so they aren't read as letters.
  takeBullets(box) {
    const p = this.page, dark = p.small.filter(s => inside(s, box) && s.w < 120 && s.h < 60);
    for (const b of p.blobs) {
      if (!inside(b, box) || b.taken) continue;
      const row = dark.filter(s => s !== b && s.y < b.y1 + 10 && s.y1 > b.y - 10);
      if (row.some(s => s.x < b.x && s.x > b.x - 300)) continue;
      const next = row.filter(s => s.x >= b.x1).sort((a, c) => a.x - c.x).slice(0, 4);
      if (!next.length || next[0].x - b.x1 > 40) continue;
      const tall = next.reduce((a, c) => c.h > a.h ? c : a), at = ((b.y + b.y1) / 2 - tall.y) / tall.h;
      if (tall.h < 14 || at < .2 || at > .85) continue;
      b.taken = true;
      p.bullets.push(b);
      wipe(p.clean, b);
    }
  }
  words(box, psm = 6) {
    const b = { x: Math.max(0, Math.round(box.x)), y: Math.max(0, Math.round(box.y)), w: Math.round(box.w), h: Math.round(box.h) };
    if (b.w < 12 || b.h < 12 || this.empty(b)) return [];
    b.w = Math.min(b.w, this.page.clean.w - b.x);
    b.h = Math.min(b.h, this.page.clean.h - b.y);
    return this.ocr.words(crop(this.page.clean, b), psm).map(w => ({ ...w, x: w.x + b.x, y: w.y + b.y })).filter(w => w.text.trim() && !/^[|_—–~\-.,'‘’`]$/.test(w.text.replace(/[—–]/, '-')) || /^[—–-]$/.test(w.text));
  }
  empty(b) {
    const { g, w } = this.page.clean;
    let n = 0;
    for (let y = b.y; y < Math.min(this.page.clean.h, b.y + b.h); y++) for (let x = b.x, e = Math.min(w, b.x + b.w); x < e; x++) if (g[y * w + x] < 170 && ++n > 25) return false;
    return true;
  }
  text(box, psm = 6) { return tidy(this.words(box, psm).map(w => w.text).join(' ')); }
  // A number or short value in a small box, enlarged and with room around it.
  value(box, kind = 'number') {
    const src = this.page.clean, b = { x: Math.max(0, Math.round(box.x)), y: Math.max(0, Math.round(box.y)), w: Math.round(box.w), h: Math.round(box.h) };
    let x0 = b.x + b.w, x1 = b.x, y0 = b.y + b.h, y1 = b.y;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (src.g[y * src.w + x] < 190) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; if (y >= y1) y1 = y + 1; }
    if (x1 - x0 < 3 || y1 - y0 < 2) return '';
    const text = this.ocr.small(crop(src, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }), kind);
    return text;
  }
  /* lines of words, each word with how it looks */
  lines(box) {
    const words = this.words(box), { img, chips } = this.page;
    for (const w of words) {
      w.chip = chips.findIndex(c => w.x + w.w / 2 > c.x && w.x + w.w / 2 < c.x + c.w && w.y + w.h / 2 > c.y && w.y + w.h / 2 < c.y + c.h);
      w.ink = stroke(img, w);
    }
    for (const t of this.page.tags) if (inside(t, box, 4)) words.push(this.tag(t, words));
    const lines = [];
    const inks = words.filter(w => w.chip < 0 && w.ink && w.text.length > 1).map(w => w.ink).sort((a, b) => a - b), usual = inks[inks.length >> 1] || 2;
    for (const w of words) w.bold = w.chip < 0 && !w.tag && /[\p{L}\p{N}]/u.test(w.text) && w.ink > Math.max(2.5, usual * 1.24);
    lines.usual = usual;
    for (const w of words.sort((a, b) => a.line - b.line || a.x - b.x)) {
      const l = lines[lines.length - 1];
      if (l && l.id === w.line) { l.words.push(w); l.y = Math.min(l.y, w.y); l.y1 = Math.max(l.y1, w.y + w.h); l.x1 = Math.max(l.x1, w.x + w.w); }
      else lines.push({ id: w.line, words: [w], x: w.x, y: w.y, y1: w.y + w.h, x1: w.x + w.w });
    }
    lines.sort((a, b) => a.y - b.y);
    return lines;
  }
  // a black label such as A<2, white on black, put back in its line
  tag(t, words) {
    const box = { x: t.x + 3, y: t.y + 3, w: t.w - 6, h: t.h - 6 }, c = crop(this.page.img, box);
    c.g = c.g.map(v => 255 - v);
    const text = this.ocr.small(c, 'potency').replace(/\s/g, '').replace(/^([MARIP])<?/, '$1 < ');
    const mate = words.find(w => w.y < t.y + t.h - 8 && w.y + w.h > t.y + 8);
    return { text: `{${text}}`, x: t.x, y: t.y, w: t.w, h: t.h, line: mate ? mate.line : 9e9 + t.y, chip: -1, tag: true };
  }
  /* text with headings, paragraphs and lists, written the way notes are: # heading, - item, **bold**, [chosen] */
  rich(box, { headings = true } = {}) {
    box = { ...box };
    this.takeBullets(box);
    const read = this.lines(box), lines = read.filter(l => l.words.some(w => /[\p{L}\p{N}]/u.test(w.text))), out = [];
    let last = null;
    for (const l of lines) {
      const mid = (l.y + l.y1) / 2;
      const bullet = this.page.bullets.some(b => inside(b, box, 2) && b.x < l.x && near((b.y + b.y1) / 2, mid, 16));
      // a dash at the start of a line is a list too
      let dash = false;
      const close = last && mid - last.mid < 47, goesOn = close && !last.head && !last.li;
      if (goesOn && l.x1 - l.x > box.w * .75 && /^[—–-]/.test(l.words[0].text)) l.words[0].text = l.words[0].text.replace(/^[—–-]/, '— ').trim();
      else if (/^[—–-]$/.test(l.words[0].text)) { dash = true; l.words.shift(); } else if (/^[—–]\S/.test(l.words[0].text)) { dash = true; l.words[0].text = l.words[0].text.slice(1); }
      if (!l.words.length) continue;
      // the name of an ability on the left and its kind on the right
      const cut = l.words.findIndex((w, i) => i && w.x - l.words[i - 1].x - l.words[i - 1].w > 90);
      if (headings && !bullet && cut > 0) {
        const left = l.words.slice(0, cut), right = l.words.slice(cut);
        if (left.length > 1 && left[0].w < 46 && !/^[A-Z][a-z]/.test(left[0].text)) left.shift();   // its little picture
        if (left.some(w => w.bold) && !right.some(w => w.bold)) { out.push({ kind: 'h', text: `${plain(left)} · ${plain(right)}` }); last = { mid, y1: l.y1, head: true, li: false }; continue; }
      }
      // "Effect:" and the like are a little thinner than full bold
      const colon = l.words.findIndex(w => /:$/.test(w.text));
      if (colon >= 0 && colon < 5 && l.words.slice(0, colon + 1).every(w => w.chip < 0)) {
        const label = l.words.slice(0, colon + 1).filter(w => w.ink), ink = label.reduce((t, w) => t + w.ink, 0) / (label.length || 1);
        if (!goesOn && ink > read.usual * 1.12) l.words.slice(0, colon + 1).forEach(w => { w.bold = true; });
      }
      const all = l.words.every(w => w.bold || w.chip >= 0 || /^[^\p{L}\p{N}]+$/u.test(w.text) || (/:$/.test(w.text) && w.ink > read.usual * 1.1));
      const head = headings && all && !bullet && !dash && l.words.every(w => w.chip < 0) && !/[:,.]$/.test(l.words.at(-1).text);
      if (all && bullet) l.words.forEach(w => { w.bold = false; });      // a whole item in bold says nothing
      const part = runs(l.words);
      if (head) out.push({ kind: 'h', text: plain(l.words) });
      else if (bullet || dash) out.push({ kind: 'li', text: part });
      else if (close && out.length && !last.head) out.at(-1).text = join(out.at(-1).text, part);
      else out.push({ kind: 'p', text: part });
      last = { mid, y1: l.y1, head, li: bullet || dash };
    }
    return out.map(b => (b.kind === 'h' ? '# ' : b.kind === 'li' ? '- ' : '') + tidy(b.text)).filter(t => t.replace(/[#\-\s*]/g, ''));
  }
  // text in the columns between a card's upright lines
  columns(card, top, bottom = card.y + card.h - 12) {
    const cuts = this.page.frames.concat(this.page.lines).filter(s => s.w <= 8 && s.h > 120 && inside(s, card) && s.y < top + 120).map(s => s.x).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 40);
    const edges = [card.x + 8, ...cuts, card.x + card.w - 8];
    return edges.slice(1).map((x1, i) => ({ x: edges[i] + (i ? 10 : 0), y: top, w: x1 - edges[i] - (i ? 16 : 6), h: bottom - top }));
  }
}
const crop = (img, b) => { const g = new Uint8Array(b.w * b.h); for (let y = 0; y < b.h; y++) g.set(img.g.subarray((b.y + y) * img.w + b.x, (b.y + y) * img.w + b.x + b.w), y * b.w); return { w: b.w, h: b.h, g }; };
// How thick the strokes of a word are: twice its ink, divided by the length of its edges.
function stroke(img, w) {
  const { g, w: W } = img;
  let ink = 0, edge = 0;
  for (let y = w.y; y < w.y + w.h; y++) for (let x = w.x; x < w.x + w.w; x++) {
    const v = 255 - g[y * W + x];
    ink += v;
    edge += Math.abs(v - 255 + g[y * W + x + 1]) + Math.abs(v - 255 + g[(y + 1) * W + x]);
  }
  return edge ? 2 * ink / edge : 0;
}
const plain = words => tidy(words.map(w => w.text).join(' '));
function runs(words) {
  let out = '', open = '';
  const close = () => { if (open === 'b') out = out.trimEnd() + '** '; if (open === 'c') out = out.trimEnd() + '] '; open = ''; };
  let chip = -1;
  for (const w of words) {
    const kind = w.chip >= 0 ? 'c' : w.bold ? 'b' : '';
    if (kind !== open || (kind === 'c' && w.chip !== chip)) { close(); if (kind === 'b') out += '**'; if (kind === 'c') out += '['; open = kind; chip = w.chip; }
    out += w.text + ' ';
  }
  close();
  return out.trim();
}
const join = (a, b) => a.endsWith('**') && b.startsWith('**') ? a.slice(0, -2) + ' ' + b.slice(2) : a + ' ' + b;
const tidy = t => t.replace(/[“”]/g, '"').replace(/\s+/g, ' ').replace(/\s+([,.;:!?)])/g, '$1').replace(/\(\s+/g, '(')
  .replace(/\bO(?= (Stamina|until|damage)\b)/g, '0')
  .replace(/(\d)\s*[8S]kill(s?)\b/g, '$1 Skill$2').replace(/(^|\s)(\d{1,2})(?=[a-z]{3,})/g, '$1$2 ').replace(/\s—\s?|—/g, ' — ').replace(/\bl(?= (damage|square|Skill)\b)/g, '1').replace(/\*\*\s*\*\*/g, ' ').trim();
const same = (a, b) => a.toLowerCase().replace(/[^a-z]/g, '') === b.toLowerCase().replace(/[^a-z]/g, '');
const caps = t => t.toLowerCase().replace(/(^|[\s\-/(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(A|An|And|Of|The|To|For|In|On|With|By|From|Or)\b/g, (m, x, at) => at ? m.toLowerCase() : m);


/* ---------- the whole sheet ---------- */
const at = (card, x, y, w, h) => ({ x: card.x + x, y: card.y + y, w, h });
const inFrames = (page, card, w, h, d = 14) => page.frames.concat(page.lines).filter(s => inside(s, card) && near(s.h, h, d) && s.w >= w[0] && s.w <= w[1]).sort((a, b) => a.x - b.x);
const inner = (s, pad) => ({ x: s.x + pad, y: s.y + pad, w: s.w - pad * 2, h: s.h - pad * 2 });
const num = t => t.replace(/−/g, '-').replace(/^\+\s*/, '+').trim();
const RULES = /^(main actions|move actions|maneuvers|edges and banes|movement|falling|carry three safely|concealment|critical hits?|climbing.*|jumping|cover|difficult terrain|dying.*|flanking|hiding|high ground|shifting|.*during the move|opportunity attacks?|invisible creatures|invisibility|slamming.*|sneaking|.*multiple creatures)$/i;

function readHeader(r, c) {
  const t = (x, y, w, h) => r.text(at(c, x, y, w, h), 7), v = (x, y, w, h) => num(r.value(at(c, x, y, w, h)));
  return { name: t(46, 146, 1180, 74), ancestry: t(46, 270, 590, 46), class: t(646, 270, 580, 46), career: t(46, 366, 590, 48), subclass: t(646, 366, 580, 48),
    level: v(2296, 196, 170, 92), wealth: v(1386, 376, 200, 64), renown: v(1786, 376, 200, 64), xp: v(2196, 376, 200, 64) };
}
function readStats(r, c) {
  const p = r.page, v = (x, y, w, h) => num(r.value(at(c, x, y, w, h)));
  const big = inFrames(p, c, [140, 160], 152).filter(s => s.x < c.x + c.w * .4).slice(0, 5), boxes = inFrames(p, c, [100, 200], 62, 5).slice(0, 4);
  const out = {};
  ['might', 'agility', 'reason', 'intuition', 'presence'].forEach((k, i) => { out[k] = big[i] ? num(r.value(inner(big[i], 20))) : ''; });
  ['size', 'speed', 'disengage', 'stability'].forEach((k, i) => { out[k] = boxes[i] ? num(r.value(inner(boxes[i], 9), k === 'size' ? 'size' : 'number')) : ''; });
  return { ...out, winded: v(1238, 186, 66, 40), dying: v(1420, 186, 70, 40), stamina: v(1276, 272, 162, 56), recovery: v(1594, 272, 100, 56), recoveries: v(1726, 272, 100, 56),
    resource: r.text(at(c, 1908, 262, 244, 64), 7), surge: v(2446, 284, 62, 40) };
}
function readKit(r, c, body) {
  const boxes = inFrames(r.page, c, [110, 180], 68, 6), mods = ['Speed', 'Disengage', 'Stamina', 'Stability', 'Melee distance', 'Ranged distance'];
  const t = (x, y, w, h) => r.text(at(c, x, y, w, h), 7), v = x => num(r.value(at(c, x - 38, 572, 76, 48)));
  const effects = r.page.lines.filter(s => inside(s, c) && s.h <= 8 && s.w > 150 && s.y > c.y + 690 && s.y < c.y + 780).sort((a, b) => b.y - a.y)[0];
  return { kit: t(60, 134, 850, 62), weapon: t(50, 254, 400, 60), armor: t(510, 254, 400, 60),
    mods: mods.map((k, i) => [k, boxes[i] ? num(r.value(inner(boxes[i], 9))) : '']),
    melee: [136, 253, 367].map(v), ranged: [598, 715, 826].map(v),
    effects: r.rich({ x: c.x + 20, y: effects ? effects.y + 8 : c.y + 752, w: c.w - 40, h: c.y + c.h - 12 - (effects ? effects.y + 8 : c.y + 752) }).join('\n') };
}
function readSkills(r, c) {
  const dia = r.page.diamonds.filter(d => inside(d, c)).sort((a, b) => a.y - b.y || a.x - b.x), words = r.words({ x: c.x + 20, y: c.y + 180, w: c.w - 40, h: c.h - 190 }), groups = [];
  const rows = new Map();
  for (const w of words) {
    const mid = w.y + w.h / 2, d = dia.filter(d => near(d.y + 15, mid, 20) && d.x < w.x).sort((a, b) => b.x - a.x)[0];
    if (d) (d.words ||= []).push(w);
    else if (/^[A-Z]{3,}$/.test(w.text)) rows.set(w.y, w);
  }
  const heads = [...rows.values()].map(w => ({ y: w.y, name: caps(w.text), items: [] })).sort((a, b) => a.y - b.y);
  for (const d of dia) { const h = heads.filter(h => h.y < d.y).at(-1); if (h && d.words) h.items.push([tidy(d.words.sort((a, b) => a.x - b.x).map(w => w.text).join(' ')), d.on ? 1 : 0, d.x]); }
  for (const h of heads) if (h.items.length) groups.push([h.name, h.items.sort((a, b) => a[0].localeCompare(b[0])).map(x => x.slice(0, 2))]);
  return groups;
}
function readCulture(r, c) {
  const t = (x, y, w, h) => r.text(at(c, x, y, w, h), 7), x = (...b) => r.rich(at(c, ...b), { headings: false }).join('\n');
  return { name: t(40, 172, 580, 62), language: x(670, 158, 570, 112), note: r.text(at(c, 1270, 120, 610, 170)), languages: x(1905, 150, 585, 365),
    environment: [t(46, 346, 570, 46), x(46, 404, 576, 122)], organization: [t(672, 346, 570, 46), x(672, 404, 576, 122)], upbringing: [t(1296, 346, 570, 46), x(1296, 404, 576, 122)] };
}
function readCareer(r, c) {
  const x = (...b) => r.rich(at(c, ...b)).join('\n');
  return { name: r.text(at(c, 90, 122, 700, 62), 7), benefit: x(40, 250, 800, 368), title: r.text(at(c, 90, 666, 700, 44), 7), rest: x(40, 722, 800, 320) };
}
function readComplication(r, c) {
  const x = (...b) => r.rich(at(c, ...b)).join('\n');
  return { name: r.text(at(c, 90, 122, 700, 62), 7), benefit: x(40, 250, 800, 368), rest: x(40, 664, 800, 380) };
}
const TIER = ['≤11', '12–16', '17+'];
function readAbility(r, c, frame, rule) {
  const p = r.page, left = frame.x + 12, width = frame.w - 24, floor = frame.y + frame.h - 14;
  const arc = p.small.find(s => inside(s, c) && s.x > c.x + c.w - 150 && s.y < c.y + 120 && s.w >= 55 && s.w <= 95 && s.h >= 40 && s.h <= 90);
  const out = { type: caps(r.text({ x: c.x + 120, y: c.y, w: c.w - 240, h: 48 }, 7)) };
  out.cost = arc ? num(r.value({ x: arc.x + 15, y: arc.y + 9, w: arc.w - 30, h: 40 })).replace(/\D/g, '') : '';
  if (arc) wipeBox(p.clean, { x: arc.x - 2, y: arc.y - 2, w: arc.w + 4, h: 84 });
  out.name = caps(r.text({ x: left, y: c.y + 50, w: width, h: rule.y - c.y - 52 }));
  let y = rule.y + rule.h + 2;
  const ring = p.rings.filter(s => inside(s, c) && s.x > c.x + c.w * .3).sort((a, b) => a.y - b.y)[0];
  const under = p.lines.filter(s => inside(s, c) && s.h <= 8 && s.w > 120 && s.y > y + 8 && (!ring || s.y < ring.y)).sort((a, b) => a.y - b.y)[0];
  if (under) { out.flavor = r.text({ x: left, y, w: width, h: under.y - y }); y = under.y + 6; }
  if (ring) {
    wipeBox(p.clean, { x: ring.x - 3, y: ring.y - 3, w: ring.w + 5, h: ring.h + 6 });
    wipeBox(p.clean, { x: left, y: ring.y - 4, w: 40, h: 44 });
      const keys = [], act = [];
    for (const l of r.lines({ x: left, y, w: width, h: ring.y - 2 - y })) {
      const cut = l.words.findIndex((w, i) => w.x - (i ? l.words[i - 1].x + l.words[i - 1].w : left) > 60);
      keys.push(...(cut < 0 ? l.words : l.words.slice(0, cut)));
      if (cut >= 0) act.push(...l.words.slice(cut));
    }
    out.keywords = plain(keys);
    out.action = plain(act);
    const col = (x, w) => { const got = []; let was = 0; for (const l of r.lines({ x, y: ring.y - 6, w, h: Math.min(150, floor - ring.y) })) { const mid = (l.y + l.y1) / 2; if (was ? mid - was > 46 : mid > ring.y + 34) break; was = mid; got.push(...l.words); } return [plain(got), was]; };
    const [distance, a] = col(left + 38, ring.x - left - 44), [target, b] = col(ring.x + ring.w + 2, left + width - ring.x - ring.w);
    Object.assign(out, { distance, target });
    y = Math.max(a, b, ring.y + 16) + 19;
  }
  // what is left: text, with each power roll's three results in their places
  const tiers = p.tiers.filter(s => inside(s, c) && s.x < left + 30).sort((a, b) => a.y - b.y), body = [];
  tiers.forEach((t, i) => {
    if (t.y - y > 16) body.push(...r.rich({ x: left, y, w: width, h: t.y - 6 - y }));
    const next = tiers[i + 1], box = { x: t.x + t.w + 2, y: t.y - 8, w: left + width - t.x - t.w - 2, h: Math.min(next && (i + 1) % 3 ? next.y - t.y : 260, floor - t.y) }, got = [];
    let was = 0;
    for (const l of r.lines(box)) { const mid = (l.y + l.y1) / 2; if (was ? mid - was > 46 : mid > t.y + 46) break; was = mid; got.push(...l.words); }
    body.push(`${TIER[i % 3]}: ${tidy(runs(got))}`);
    y = Math.max(was + 19, t.y + t.h + 2);
  });
  if (floor - y > 16) body.push(...r.rich({ x: left, y, w: width, h: floor - y }));
  out.text = body.join('\n').replace(/^(?:# |\*\*)?(Power Roll[^*\n]*)(?:\*\*)?$/gm, '**$1**');
  return out;
}

async function readSheet(pages, ocr, tell) {
  const r = new Reader(ocr), sheet = { version: 1, abilities: [], cards: [] };
  for (let n = 0; n < pages.length; n++) {
    await tell(n, 0);
    const img = await pages[n](), page = r.open(img);
    for (let i = 0; i < page.cards.length; i++) {
      await tell(n, i / page.cards.length);
      const c = page.cards[i];
      try { readCard(r, c, n, sheet); } catch (e) { sheet.cards.push({ title: 'Unread part', text: '' }); }
    }
  }
  sheet.cards = sheet.cards.filter(x => x.text);
  return sheet;
}
function readCard(r, c, n, sheet) {
  const p = r.page, frame = p.frames.find(s => inside(s, c) && s.w > c.w - 60 && s.h > c.h - 60);
  const rules = p.lines.filter(s => s.w > 150 && s.h >= 15 && s.h < 50 && inside(s, c) && s.y > c.y + 50 && s.y < c.y + 210).sort((a, b) => a.y - b.y), rule = rules[0];
  if (frame && rule) { const a = readAbility(r, c, frame, rule); if (a.name) sheet.abilities.push(a); return; }
  const wide = c.w > p.img.w * .9;
  if (n === 0 && wide && !rule && c.y < 60) return void Object.assign(sheet, { hero: readHeader(r, c) });
  if (n === 0 && wide && !sheet.stats) return void (sheet.stats = readStats(r, c));
  const title = rule ? r.text({ x: c.x + 24, y: c.y + 4, w: c.w - 48, h: rule.y - c.y - 6 }) : '', is = t => same(title, t);
  if (/^equipment and mod/i.test(title)) sheet.kit = readKit(r, c);
  else if (is('conditions')) {
    const last = r.text({ x: c.x + 24, y: c.y + c.h - 110, w: c.w - 48, h: 100 });
    sheet.saveEnds = (last.match(/=\s*(\d+)/) || [])[1] || '6';
  } else if (is('culture')) sheet.culture = readCulture(r, c);
  else if (is('career')) sheet.career = readCareer(r, c);
  else if (is('complication')) sheet.complication = readComplication(r, c);
  else if (is('skills')) sheet.skills = readSkills(r, c);
  else if (!rule && n === 0 && c.h < 240) {
    const text = r.text({ x: c.x + 10, y: c.y + 6, w: c.w - 20, h: 64 });
    if (/potency/i.test(text)) ['weak', 'average', 'strong'].forEach((k, i) => { const b = inFrames(p, c, [120, 200], 118, 12)[i]; (sheet.potency ||= {})[k] = b ? num(r.value({ x: b.x + 12, y: b.y + 46, w: b.w - 24, h: b.h - 58 })) : ''; });
    else for (const w of chipsIn(r, c)) (sheet[w.x < c.x + c.w / 2 ? 'immunities' : 'weaknesses'] ||= []).push(w.text);
  } else if (!rule && n === 0) {
    let to = null;
    for (let t of r.rich({ x: c.x + 20, y: c.y + 20, w: c.w - 40, h: c.h - 32 })) {
      const plainT = t.replace(/[#*]/g, '').trim();
      if (/^(GAINING|SPENDING|YOUR TURN)\b/.test(plainT) && plainT === plainT.toUpperCase()) { to = { title: caps(plainT), text: '', page: n, side: true }; sheet.cards.push(to); continue; }
      if (!to || /^Gain When$/i.test(plainT)) continue;
      if (/^(Move Actions|Main Actions|Maneuvers)$/.test(plainT)) t = '# ' + plainT;
      if (/^Gaining/.test(to.title)) t = plainT.replace(/^(?:- )?\+?(\S{1,4}) (?=[A-Z])/, '- **+$1** ');
      t = t.replace(/^(- .+) (Main Actions|Maneuvers)$/, '$1\n# $2');
      to.text += (to.text ? '\n' : '') + t;
    }
  } else if (rule) {
    if (is('roll modifiers')) {
      const marks = p.small.filter(s => inside(s, c) && near(s.w, s.h, 3) && s.w >= 18 && s.w <= 40 && s.area > s.w * s.h * .5 && s.x > c.x + c.w * .8);
      marks.forEach(m => wipeBox(p.clean, { x: m.x - 2, y: m.y - 2, w: m.w + 4, h: m.h + 4 }));
      const list = [], ls = r.lines({ x: c.x + 24, y: rule.y + rule.h + 4, w: c.w - 48, h: c.y + c.h - rule.y - rule.h - 16 });
      for (const l of ls) { const m = marks.find(m => near(m.y + m.h / 2, (l.y + l.y1) / 2, 18)); if (m || !list.length) list.push(`# ${plain(l.words)}${m ? ' · ' + mark(p.img, m) : ''}`); else list.push(plain(l.words)); }
      sheet.cards.push({ title: 'Roll Modifiers', text: list.join('\n'), page: n });
      return;
    }
    const text = r.columns(c, rule.y + rule.h + 4).flatMap(b => r.rich(b)).join('\n');
    const clean = is('projects') || /^projects/i.test(title) ? text.split('\n').filter(t => !/^(# )?\**Project Name/.test(t) && !/^\W*$/.test(t)).join('\n') : text;
    const calm = /^(class features|ancestry)/i.test(title);           // there, bold items say nothing
    const name = /^projects/i.test(title) ? 'Projects' : /^leveled treasures/i.test(title) ? 'Leveled Treasures' : caps(title);
    sheet.cards.push({ title: name, text: calm ? clean.replace(/^- .*$/gm, t => t.replace(/\*\*/g, '')) : clean, page: n, rules: RULES.test(title) });
  } else sheet.cards.push({ title: 'More', text: r.rich({ x: c.x + 20, y: c.y + 16, w: c.w - 40, h: c.h - 28 }).join('\n'), page: n });
}
function mark(img, m) {
  const rows = [];
  for (let y = m.y + 3; y < m.y1 - 3; y++) {
    let a = 1e9, b = -1;
    for (let x = m.x + 3; x < m.x1 - 3; x++) if (img.g[y * img.w + x] > 190 && (x - m.x - m.w / 2) ** 2 + (y - m.y - m.h / 2) ** 2 < (m.w / 2 - 3) ** 2) { a = Math.min(a, x); b = Math.max(b, x); }
    if (b >= 0) rows.push(b - a);
  }
  if (!rows.length) return '';
  const two = rows.slice(1).some((w, i) => Math.abs(w - rows[i]) > 4);      // a second arrow starts over
  return (two ? 'double ' : '') + (rows[0] < rows.at(-1) ? 'edge' : 'bane');
}
const chipsIn = (r, c) => r.page.chips.filter(b => inside(b, c)).map(b => ({ x: b.x, text: r.text({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4 }, 7) })).filter(w => w.text);

if (typeof module !== 'undefined') module.exports = { Reader, readSheet, shapes, inside };
