// Reads and saves everything.

/* ---------- storage ----------
   All of it is private to the person using the app, under data/users/<id>/lists:
   players            one document per player: { name, campaign, created }
   <player>-folders   that player's folders: { name, created }
   <player>-notes     that player's notes, each with the id of its folder; none means Unassigned,
   <player>-npcs      that player's NPCs: { name, place, text, folder, created, updated },
   <player>-places    that player's places: { name, text, folder, created, updated },
   <player>-npcfolders, <player>-placefolders   and the folders they are in,
   <player>-items     things carried: { name, text, created, updated }
   <player>-purse     one document, 'coins': { copper, silver, gold }
   <player>-sheet     the imported sheet: 'info' { name, stamp, pages: [{ w, h, parts }] },
                      '<stamp>-data' what was read from it, 'play' what changes during a game,
                      and each page's picture as text, cut into parts small enough to store,
   one document per note: { title, text, created, updated }.
   Notes from before titles had their own field have only text; its first line is the title. */
const split = text => {
  const t = String(text ?? '').trim(), i = t.indexOf('\n');
  return i < 0 ? [t, ''] : [t.slice(0, i).trim(), t.slice(i + 1).trim()];
};
const titled = d => {
  if (d.title != null) return { ...d, title: String(d.title), text: String(d.text ?? '') };
  const [title, text] = split(d.text);
  return { ...d, title, text };
};
let root = null, db = null, offline = false;
const lists = {};                       // player -> { notes, ready, slow, error }

const fresh = () => ({
  notes: new Map(), npcs: new Map(), places: new Map(), items: new Map(), purse: new Map(), folders: new Map(), npcfolders: new Map(), placefolders: new Map(),
  got: {}, ready: {}, slow: false, error: false, on: false
});
const READ = {
  notes: d => titled(d),
  npcs: d => ({ name: String(d.name ?? ''), place: String(d.place ?? ''), text: String(d.text ?? ''), folder: d.folder }),
  items: d => ({ name: String(d.name ?? ''), text: String(d.text ?? '') }),
  purse: d => ({ copper: +d.copper || 0, silver: +d.silver || 0, gold: +d.gold || 0 }),
  places: d => ({ name: String(d.name ?? ''), text: String(d.text ?? ''), folder: d.folder }),
  folders: d => ({ name: String(d.name ?? '') }),
  npcfolders: d => ({ name: String(d.name ?? '') }),
  placefolders: d => ({ name: String(d.name ?? '') })
};
const listFor = r => {
  const l = lists[r] ||= fresh();
  if (db && !l.on) {
    l.on = true;
    const timer = setTimeout(() => { l.slow = true; redraw(); }, 10000);
    for (const kind in READ) db.collection(`${root}/${r}-${kind}`).onSnapshot(snap => {
      if (!snap.metadata.fromCache) l.ready[kind] = true;
      if (allReady(l)) { clearTimeout(timer); l.slow = false; }
      l.got[kind] = true;
      l[kind] = new Map(snap.docs.map(d => {
        const v = d.data();
        return [d.id, { ...READ[kind](v), id: d.id, player: r, kind, created: v.created || 0, updated: v.updated || 0 }];
      }));
      redraw();
    }, () => { clearTimeout(timer); l.error = true; redraw(); });
  }
  return l;
};
const allReady = l => Object.keys(READ).every(kind => l.ready[kind]);
const nameOf = it => (it.kind === 'notes' ? it.title : it.name).trim();

// One write at a time per note or NPC; only the newest waiting version is sent.
const waiting = new Map(), busy = new Map();
const body = it => ({
  ...(it.kind === 'notes' ? { title: it.title } : { name: it.name }),
  ...(it.kind === 'npcs' && { place: it.place }),
  text: it.text, created: it.created, updated: it.updated,
  ...(it.folder && { folder: it.folder })
});
const write = (it, gone) => {
  const key = `${it.player}-${it.kind}/${it.id}`;
  waiting.set(key, { it, gone });
  if (!busy.has(key)) busy.set(key, (async () => {
    try {
      while (waiting.has(key)) {
        const w = waiting.get(key), ref = db.doc(`${root}/${key}`);
        waiting.delete(key);
        if (w.gone) await ref.delete(); else await ref.set(body(w.it));
      }
    } finally { busy.delete(key); }
  })());
  return busy.get(key);
};
const KIND = {
  npcs: { one: 'NPC', many: 'NPCs', say: 'NPC', tab: 'npc', icon: 'M12 12a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zm-8 9a8 8 0 0 1 16 0' },
  places: { one: 'Place', many: 'places', say: 'place', tab: 'places', icon: 'M12 21.500s-7-6.200-7-11.500a7 7 0 0 1 14 0c0 5.300-7 11.500-7 11.500zM12 7.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5z' },
  items: { one: 'Item', many: 'items', say: 'item', tab: 'items' },
  notes: { one: 'Note', many: 'notes', say: 'note', tab: 'notes', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5' }
};
const save = it => write(it).then(() => true, () => {
  toast(`Couldn't save the ${KIND[it.kind].say}.`, 'Try again', () => save(it), true);
  return false;
});
const remove = it => write(it, true).then(
  () => toast(`${KIND[it.kind].one} deleted.`, 'Undo', () => save(it)),
  () => toast(`Couldn't delete the ${KIND[it.kind].say}.`, 'Try again', () => remove(it), true));
const WHERE = "can't be saved on this device.";
