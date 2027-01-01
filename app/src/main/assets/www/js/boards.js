// Notes, NPCs and Places: cards in folders.

/* ---------- cards ---------- */
const makeCard = (key, sticky) => {
  const li = document.createElement('li');
  li.dataset.key = key;
  li.innerHTML = `<div class="${sticky ? 'open' : 'npc'}"><button type="button" class="name"><b></b></button>${sticky ? '' : '<small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.500s-7-6.200-7-11.500a7 7 0 0 1 14 0c0 5.300-7 11.500-7 11.500zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z"/></svg><i></i></small>'}<span></span></div><button type="button" class="del"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>`;
  return li;
};
const fillCard = (li, x) => {
  li.querySelector('b').textContent = nameOf(x);
  const small = li.querySelector('small'), span = li.querySelector('span');
  if (small) { small.hidden = !x.place; fillText(small.querySelector('i'), x.place || '', ['places']); }
  span.hidden = !x.text;
  fillText(span, x.text, others(x.kind));
  li.querySelector('.del').setAttribute('aria-label', `Delete ${KIND[x.kind].say}: ${nameOf(x).slice(0, 60)}`);
};
const onCard = box => box.addEventListener('click', e => {
  const li = e.target.closest('li');
  if (!li || e.target.closest('.ref')) return;
  const x = lists[player][box.parentNode.id].get(li.dataset.key.split('/')[1]);
  if (!x) return;
  if (!e.target.closest('.del')) return x.kind === 'notes' ? openNote(x) : openItem(x.kind, x);
  ((li.nextElementSibling || li.previousElementSibling)?.querySelector('.del') || box.parentNode.querySelector('.lead')).focus({ preventScroll: true });
  remove(x);
});
const message = (l, what, empty) => offline ? `${what} ${WHERE}`
  : l.error ? `Your ${what === 'NPCs' ? what : what.toLowerCase()} stopped updating. Reload the page to try again.`
  : empty === null ? '' : l.slow ? `Your ${what === 'NPCs' ? what : what.toLowerCase()} can't be reached yet. Still trying…` : empty;

/* ---------- Notes, NPCs and Places: cards in folders ---------- */
const UN = 'unassigned';
const BOARDS = {
  notes: { kind: 'notes', tab: 'notes', box: 'folders', folders: 'folders', state: 'state', add: 'add', addf: 'addf', what: 'Notes', shut: 'drawandhelp-shut-', empty: 'New notes land here.', hint: 'Hold a note and drag it here.' },
  npcs: { kind: 'npcs', tab: 'npc', box: 'nfolders', folders: 'npcfolders', state: 'nstate', add: 'addn', addf: 'addnf', what: 'NPCs', shut: 'drawandhelp-shutnpcs-', empty: 'New NPCs land here.', hint: 'Hold an NPC and drag it here.' },
  places: { kind: 'places', tab: 'places', box: 'lfolders', folders: 'placefolders', state: 'lstate', add: 'addl', addf: 'addlf', what: 'Places', shut: 'drawandhelp-shutplaces-', empty: 'New places land here.', hint: 'Hold a place and drag it here.' }
};
const shut = b => { try { return JSON.parse(localStorage.getItem(b.shut + player)) || []; } catch { return []; } };   // closed folders, remembered on this device
const keepShut = (b, ids) => { try { localStorage.setItem(b.shut + player, JSON.stringify(ids)); } catch {} };
const folderOf = (l, x) => l[BOARDS[x.kind].folders].has(x.folder) ? x.folder : UN;   // a deleted folder's cards are unassigned
const makeFolder = (id, b) => {
  const el = document.createElement('section');
  el.className = 'folder';
  el.dataset.id = id;
  el.innerHTML = '<header><h2><button type="button" class="toggle"><span></span><small></small></button></h2>' + (id === UN ? '' : '<button type="button" class="fedit"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/></svg></button><button type="button" class="fbin"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg></button>') + `</header><div class="fbody"><p class="fhint"></p><ul class="cards ${b.kind === 'notes' ? 'stick' : 'info'}"></ul></div>`;
  return el;
};
const drawBoard = b => {
  const l = listFor(player), box = $(b.box), closed = shut(b), got = l.got[b.kind] && l.got[b.folders];
  const cards = got ? [...l[b.kind].values()].sort(b.kind === 'notes' ? (x, y) => y.updated - x.updated : byName) : [];
  const folders = got ? [{ id: UN, name: 'Unassigned' }, ...[...l[b.folders].values()].sort((x, y) => x.created - y.created)] : [];
  if (box.dataset.player !== player) { box.replaceChildren(); box.dataset.player = player; }
  const oldF = new Map([...box.children].map(el => [el.dataset.id, el]));
  const old = new Map([...box.querySelectorAll('li')].map(li => [li.dataset.key, li]));
  folders.forEach((f, at) => {
    const el = oldF.get(f.id) || makeFolder(f.id, b), mine = cards.filter(x => folderOf(l, x) === f.id), open = !closed.includes(f.id);
    oldF.delete(f.id);
    el.querySelector('.toggle span').textContent = f.name;
    el.querySelector('.toggle small').textContent = mine.length;
    el.querySelector('.toggle').setAttribute('aria-expanded', open);
    el.querySelector('.fedit')?.setAttribute('aria-label', 'Edit folder: ' + f.name);
    el.querySelector('.fbin')?.setAttribute('aria-label', 'Delete folder: ' + f.name);
    el.querySelector('.fbody').hidden = !open;
    el.querySelector('.fhint').textContent = mine.length ? '' : f.id === UN ? b.empty : b.hint;
    fillList(el.querySelector('ul'), mine, old, b.kind === 'notes');
    if (box.children[at] !== el) box.insertBefore(el, box.children[at] || null);
  });
  old.forEach(li => li.remove());
  oldF.forEach(el => el.remove());
  say(b.state, message(l, b.what, folders.length ? null : `Loading your ${KIND[b.kind].many}…`));
  $(b.add).disabled = $(b.addf).disabled = !db || l.error;
};
const fillList = (ul, items, old, sticky) => items.forEach((x, i) => {
  const key = player + '/' + x.id, li = old.get(key) || makeCard(key, sticky);
  old.delete(key);
  fillCard(li, x);
  if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
});
const byName = (x, y) => x.name.localeCompare(y.name, undefined, { sensitivity: 'base', numeric: true });
const redraw = () => {
  if (!player) return;
  const l = listFor(player);
  for (const b of Object.values(BOARDS)) if (b.tab === tab) drawBoard(b);
  if (tab === 'items') drawItems();
  drawSheet();
  paintAll();
  if (!db || !allReady(l)) return;
  // what was open before a page update opens again
  if (reopen?.player === player && tab === 'notes') {
    const was = reopen; reopen = null;
    if (was.isNew) openNew(); else if (l.notes.has(was.id)) openNote(l.notes.get(was.id), titled(was));
  }
  if (itemBack?.player === player && KIND[itemBack.kind || 'npcs'].tab === tab) {
    const was = itemBack; itemBack = null;
    openItem(was.kind || 'npcs', l[was.kind || 'npcs'].get(was.id), was);
  }
};
for (const b of Object.values(BOARDS)) {
  $(b.box).addEventListener('click', e => {
    const el = e.target.closest('header button'), id = el?.closest('.folder').dataset.id;
    if (!el) return;
    const f = lists[player][b.folders].get(id);
    if (el.classList.contains('fbin')) return askDrop(b, f);
    if (el.classList.contains('fedit')) return openFolder(b, f);
    const was = shut(b);
    keepShut(b, was.includes(id) ? was.filter(x => x !== id) : [...was, id]);
    redraw();
  });
  onCard($(b.box));
  $(b.addf).onclick = () => openFolder(b);
}
