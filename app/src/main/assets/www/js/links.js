// Typing @ links notes, NPCs and places to each other.

/* ---------- @ links ----------
   A link is plain text, "@" and the name, so it stays readable anywhere. It works while
   something of another kind has that name, and follows when that thing is renamed. */
const isWord = c => /[\p{L}\p{N}]/u.test(c || '');
const targets = kinds => kinds.flatMap(kind => [...(lists[player]?.[kind].values() || [])]).filter(nameOf);
const others = kind => kind === 'items' ? [] : ['npcs', 'places', 'notes'].filter(k => k !== kind);   // items stay plain
const findLinks = (text, names) => {
  const list = [...new Set(names)].sort((a, b) => b.length - a.length), out = [];
  for (let at = text.indexOf('@'); at > -1; at = text.indexOf('@', at + 1)) {
    if (isWord(text[at - 1])) continue;             // an email address
    const name = list.find(n => text.slice(at + 1, at + 1 + n.length).toLowerCase() === n.toLowerCase() && !isWord(text[at + 1 + n.length]));
    if (name) { out.push({ start: at, end: at + 1 + name.length, name }); at += name.length; }
  }
  return out;
};

// Shows text with its links in an element; left alone when nothing changed.
const fillText = (el, text, kinds) => {
  const found = findLinks(text, targets(kinds).map(nameOf)), sign = JSON.stringify([text, found]);
  if (el.sign === sign) return;
  el.sign = sign;
  let pos = 0;
  el.replaceChildren();
  for (const f of found) {
    const a = document.createElement('a');
    a.href = '#';
    a.className = 'ref';
    a.setAttribute('role', 'button');
    a.textContent = text.slice(f.start, f.end);
    a.dataset.name = f.name;
    a.dataset.kinds = kinds.join(' ');
    el.append(text.slice(pos, f.start), a);
    pos = f.end;
  }
  el.append(text.slice(pos));
};
// After a rename, every link to the old name gets the new one.
const renameLinks = (it, was) => {
  const old = was.trim(), now = nameOf(it);
  if (!old || !now || old === now) return;
  const l = lists[it.player], same = n => n.toLowerCase() === old.toLowerCase();
  const swap = (text, kinds) => {
    const names = kinds.flatMap(k => [...l[k].values()]).filter(x => x.id !== it.id).map(nameOf).filter(Boolean);
    if (names.some(same)) return text;              // something else still has the old name
    return findLinks(text, [...names, old]).filter(f => same(f.name)).reverse()
      .reduce((t, f) => t.slice(0, f.start + 1) + now + t.slice(f.end), text);
  };
  for (const kind of others(it.kind)) for (const x of [...l[kind].values()]) {
    const text = swap(x.text, others(kind)), place = kind === 'npcs' && it.kind === 'places' ? swap(x.place, ['places']) : x.place;
    if (text !== x.text || place !== x.place) save({ ...x, text, place });
  }
};

/* links inside the fields: a see-through layer over the text, where only links show */
const FIELDS = { text: () => others('notes'), ntext: () => others(item?.kind || 'npcs'), nplace: () => ['places'] };
const paint = id => {
  const area = $(id), layer = area.nextElementSibling;
  if (!area.offsetWidth) return;
  const cs = getComputedStyle(area);
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'letterSpacing', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']) layer.style[k] = cs[k];
  layer.style.left = area.offsetLeft + 'px';
  layer.style.top = area.offsetTop + 'px';
  layer.style.width = area.clientWidth + parseFloat(cs.borderLeftWidth) * 2 + 'px';
  layer.style.height = area.clientHeight + parseFloat(cs.borderTopWidth) * 2 + 'px';
  fillText(layer, area.value + '\n', FIELDS[id]());
  layer.scrollTop = area.scrollTop;
};
const paintAll = () => Object.keys(FIELDS).forEach(paint);

/* the list that opens after typing @ */
let pick = null;
const closePick = () => { pick?.box.remove(); pick = null; };
const suggest = id => {
  closePick();
  const area = $(id);
  if (area.selectionStart !== area.selectionEnd) return;
  const before = area.value.slice(0, area.selectionStart), m = before.match(/(?:^|[^\p{L}\p{N}])@([^@\n]{0,40})$/u);
  if (!m || m[1].startsWith(' ')) return;
  const q = m[1].toLowerCase(), kinds = FIELDS[id](), all = targets(kinds);
  if (!kinds.length) return;
  const list = all.filter(x => { const n = nameOf(x).toLowerCase(); return n.startsWith(q) || n.split(/\s+/).some(w => w.startsWith(q)); });
  if (!list.length && (all.length || q)) return;
  const box = document.createElement('div');
  box.className = 'pick';
  if (list.length) {
    box.setAttribute('role', 'listbox');
    box.setAttribute('aria-label', 'Link to');
    list.forEach((x, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === 0);
      b.innerHTML = icon(KIND[x.kind].icon) + '<span></span><small></small>';
      b.querySelector('span').textContent = nameOf(x);
      b.querySelector('small').textContent = KIND[x.kind].one;
      b.onclick = () => choose(i);
      box.append(b);
    });
  } else box.innerHTML = `<p>No ${kinds.map(k => KIND[k].many).join(' or ')} to link yet.</p>`;
  box.addEventListener('mousedown', e => e.preventDefault());       // keeps the keyboard open
  area.closest('dialog').append(box);
  pick = { id, box, list, sel: 0, at: before.length - m[1].length - 1 };
  // next to the line being typed: below it, or above when the keyboard is in the way
  const layer = area.nextElementSibling, mark = document.createElement('span');
  mark.textContent = '\u200b';
  layer.sign = null;
  layer.replaceChildren(before.slice(0, pick.at), mark, before.slice(pick.at));
  layer.scrollTop = area.scrollTop;
  const line = mark.getBoundingClientRect();
  paint(id);
  const high = box.offsetHeight, bottom = window.visualViewport?.height || innerHeight;
  const top = line.bottom + 4 + high <= bottom ? line.bottom + 4 : line.top - high - 4;
  box.style.top = Math.max(4, top) + 'px';
  box.style.left = Math.max(8, Math.min(line.left, innerWidth - box.offsetWidth - 8)) + 'px';
};
const choose = i => {
  const { id, list, at } = pick, area = $(id);
  closePick();
  area.setRangeText('@' + nameOf(list[i]) + ' ', at, area.selectionStart, 'end');
  area.focus();
  area.dispatchEvent(new Event('input', { bubbles: true }));
  closePick();
};
for (const id of Object.keys(FIELDS)) {
  const area = $(id);
  area.addEventListener('input', () => { paint(id); suggest(id); });
  area.addEventListener('scroll', () => { closePick(); paint(id); });
  area.addEventListener('blur', () => setTimeout(() => { if (pick?.id === id && document.activeElement !== area) closePick(); }, 300));
  area.addEventListener('keydown', e => {
    if (pick?.id !== id || e.isComposing) return;
    const n = pick.list.length;
    if (n && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      pick.sel = (pick.sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      [...pick.box.children].forEach((b, i) => b.setAttribute('aria-selected', i === pick.sel));
      pick.box.children[pick.sel].scrollIntoView({ block: 'nearest' });
    } else if (n && (e.key === 'Enter' || e.key === 'Tab')) choose(pick.sel);
    else if (e.key === 'Escape') closePick();
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  new ResizeObserver(() => paint(id)).observe(area);
}
$('nplace').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.defaultPrevented) { e.preventDefault(); $('ntext').focus(); } });

/* a link opens a preview; only its button goes there */
const peek = (name, kinds) => {
  const hits = targets(kinds).filter(x => nameOf(x).toLowerCase() === name.toLowerCase());
  if (!hits.length) return;
  closePick();
  $('pkbody').replaceChildren(...hits.map(x => {
    const el = document.createElement('div'), k = KIND[x.kind];
    el.className = 'pk';
    el.innerHTML = `<p class="what">${icon(k.icon)}${k.one}</p><h2></h2><p class="at"></p><p class="body"></p><div class="fbtns"><button type="button" class="go">Go to ${k.say}</button></div>`;
    el.querySelector('h2').textContent = nameOf(x);
    if (x.kind === 'npcs' && x.place) fillText(el.querySelector('.at'), x.place, ['places']); else el.querySelector('.at').remove();
    if (x.text) fillText(el.querySelector('.body'), x.text, others(x.kind)); else el.querySelector('.body').remove();
    el.querySelector('.go').onclick = () => goTo(x);
    return el;
  }));
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close';
  close.onclick = () => $('peek').close();
  $('pkbody').lastChild.querySelector('.fbtns').prepend(close);
  if (!$('peek').open) $('peek').showModal();
  $('peek').scrollTop = 0;
  $('pkbody').querySelector('.go').focus({ preventScroll: true });
};
document.addEventListener('click', e => {
  const a = e.target.closest?.('.ref');
  if (!a) return;
  e.preventDefault();
  if (!skipClick) peek(a.dataset.name, a.dataset.kinds.split(' '));
});
$('peek').addEventListener('click', e => { if (e.target === $('peek')) $('peek').close(); });
let goal = null;
const goTo = x => {
  $('peek').close();
  if ($('editor').open) $('editor').close();          // saves, or keeps a draft
  if ($('ndlg').open) { itemLeave(); if ($('ndlg').open) return; }   // still needs a name
  goal = x;
  const to = `#${x.player}-${KIND[x.kind].tab}`;
  if (location.hash === to) reveal(); else location.hash = to;
};
const reveal = () => {
  const x = goal;
  goal = null;
  const b = BOARDS[x.kind], at = folderOf(lists[x.player], lists[x.player][x.kind].get(x.id) || x), closed = shut(b);
  if (closed.includes(at)) { keepShut(b, closed.filter(f => f !== at)); redraw(); }
  const li = [...$(x.kind).querySelectorAll('li')].find(el => el.dataset.key === `${x.player}/${x.id}`);
  if (!li) return;
  li.scrollIntoView({ block: 'center' });
  li.querySelector('.name').focus({ preventScroll: true });
  li.classList.add('found');
  setTimeout(() => li.classList.remove('found'), 2500);
};
