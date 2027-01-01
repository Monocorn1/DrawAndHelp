// The form for an NPC, a place or an item.

/* ---------- the form for an NPC, a place or an item ---------- */
let item = null, itemBack = null;         // what the form holds; a half-filled form carried over a page update
const itemTyped = () => ({ name: $('nname').value.trim(), text: $('ntext').value.trim(), ...(item.kind === 'npcs' && { place: $('nplace').value.trim() }) });
const openItem = (kind, x, fill) => {
  const l = lists[player], npc = kind === 'npcs';
  item = x || { kind, player, name: '', place: '', text: '' };
  $('ndtitle').textContent = (x ? 'Edit ' : 'New ') + KIND[kind].say;
  $('nsave').textContent = x ? 'Save' : 'Add ' + KIND[kind].say;
  $('nname').value = (fill || item).name;
  $('nplace').value = (fill || item).place || '';
  $('ntext').value = (fill || item).text;
  $('nwhere').hidden = !npc;
  $('nname-err').hidden = true;
  $('nmove').hidden = !x || !BOARDS[kind] || !l[BOARDS[kind].folders].size;
  $('ntextl').textContent = kind === 'items' ? 'Description' : 'Notes';
  $('ntext').placeholder = kind === 'items' ? '' : 'Type @ to link';
  if (!$('nmove').hidden) fillFolders($('nfolder'), l, x);
  $('ndlg').showModal();
  $('ndlg').scrollTop = 0;
  paintAll();
  (x ? $('ndtitle') : $('nname')).focus({ preventScroll: true });
};
const fillFolders = (select, l, x) => {
  select.replaceChildren(new Option('Unassigned', UN), ...[...l[BOARDS[x.kind].folders].values()].map(f => new Option(f.name, f.id)));
  select.value = folderOf(l, x);
};
// Saves what was typed and closes. Without a name it stays open, so nothing typed is lost.
const itemDone = () => {
  const t = itemTyped(), now = Date.now(), was = item;
  const moved = !$('nmove').hidden && $('nfolder').value !== folderOf(lists[player], was);
  if (moved) t.folder = $('nfolder').value === UN ? null : $('nfolder').value;
  const typed = t.name !== was.name || t.text !== was.text || (t.place ?? '') !== (was.place ?? '');
  if (was.id && !typed && !moved) return $('ndlg').close();
  if (!t.name) { $('nname-err').hidden = false; return $('nname').focus(); }
  const saved = { id: crypto.randomUUID(), created: now, ...was, ...t, updated: now };
  $('ndlg').close();
  save(saved).then(() => {
    if (!was.id) [...document.querySelectorAll('#inside li')].find(li => li.dataset.key === `${saved.player}/${saved.id}`)?.scrollIntoView({ block: 'nearest' });
  });
  if (was.id) renameLinks(saved, was.name);
};
// Back, Escape or a tap outside: keep the typing, or just close an untouched form.
const itemLeave = () => { const t = itemTyped(); if (t.name || t.place || t.text) itemDone(); else $('ndlg').close(); };
$('addn').onclick = () => openItem('npcs');
$('addl').onclick = () => openItem('places');
$('addi').onclick = () => openItem('items');
$('nname').oninput = () => { $('nname-err').hidden = true; };
$('ncancel').onclick = () => $('ndlg').close();
$('nform').addEventListener('submit', e => { e.preventDefault(); itemDone(); });
$('ndlg').addEventListener('cancel', e => { e.preventDefault(); itemLeave(); });
$('ndlg').addEventListener('click', e => { if (e.target === $('ndlg') && e.detail) itemLeave(); });
$('ndlg').addEventListener('close', closePick);
