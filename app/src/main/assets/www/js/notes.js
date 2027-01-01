// The sticky note: write, open, edit, delete.

/* ---------- one sticky, for a new note or an open one ----------
   A new note is added when the sticky closes. Until then it is a draft in this browser.
   An open note saves by itself while you type. */
const draftKey = r => 'drawandhelp-draft-' + r;
const keepDraft = (r, title, text) => {
  try {
    if (title || text) localStorage.setItem(draftKey(r), JSON.stringify({ title, text }));
    else localStorage.removeItem(draftKey(r));
  } catch {}
};
const readDraft = r => {
  let v = '', d;
  try { v = localStorage.getItem(draftKey(r)) || ''; } catch {}
  try { d = JSON.parse(v); } catch {}
  if (!d || typeof d !== 'object') d = { text: v };
  return { title: d.title || '', text: d.text || '' };
};
let edit = null, reopen = null, editTimer;
const typed = () => ({ title: $('etitle').value.trim(), text: $('text').value.trim() });
const openSticky = (note, fill) => {
  edit = note;
  $('etitle').value = fill.title;
  $('text').value = fill.text;
  $('saved').textContent = '';
  $('need').hidden = true;
  $('edel').textContent = note.isNew ? 'Discard' : 'Delete';
  const l = lists[player];
  $('move').hidden = !!note.isNew || !l?.folders.size;
  if (!$('move').hidden) {
    fillFolders($('efolder'), l, note);
  }
  if (!$('toast').hidden && note.isNew) $('toast').hidden = true;
  $('editor').showModal();
  paintAll();
  const at = note.isNew && !fill.title ? $('etitle') : $('text');
  at.focus();
  at.setSelectionRange(at.value.length, at.value.length);
};
const openNew = () => openSticky({ isNew: true, kind: 'notes', player }, readDraft(player));
const openNote = (note, unsaved) => { openSticky({ ...note, was: note.title }, unsaved || note); if (unsaved) flush(); };
$('add').onclick = openNew;

const flush = async () => {
  clearTimeout(editTimer);
  if (!edit || edit.isNew) return;
  // A cleared title keeps the last one until a new one is typed.
  const t = typed(), title = t.title || edit.title;
  if (title === edit.title && t.text === edit.text) return;
  edit = { ...edit, title, text: t.text, updated: Date.now() };
  const mine = edit;
  $('saved').textContent = 'Saving…';
  const ok = await save(mine);
  if (edit === mine) $('saved').textContent = ok ? 'Saved' : 'Not saved';
};
$('efolder').onchange = () => {
  flush();
  const to = $('efolder').value;
  edit = { ...edit, folder: to === UN ? null : to };
  save(edit);
};
$('editor').addEventListener('input', e => {
  if (e.target.id === 'efolder') return;
  const t = typed();
  if (t.title) $('need').hidden = true;
  if (edit?.isNew) return keepDraft(edit.player, $('etitle').value, $('text').value);
  clearTimeout(editTimer);
  if (t.title || t.text) editTimer = setTimeout(flush, 600);
});
const done = () => {
  const t = typed();
  if (edit?.isNew && !t.title && t.text) { $('need').hidden = false; $('etitle').focus(); return; }
  $('editor').close();
};
$('done').onclick = done;
$('editor').addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); done(); }
  else if (e.target.id === 'etitle') { e.preventDefault(); $('text').focus(); }
});
$('edel').onclick = () => {
  const n = edit, t = typed();
  edit = null;
  $('editor').close();
  if (!n.isNew) return remove(n);
  keepDraft(n.player, '', '');
  if (t.title || t.text) toast('Note discarded.', 'Undo', () => { keepDraft(n.player, t.title, t.text); if (player === n.player && tab === 'notes') openNew(); });
};
$('editor').addEventListener('click', e => { if (e.target === $('editor')) $('editor').close(); });
$('editor').addEventListener('close', () => {
  clearTimeout(editTimer);
  closePick();
  document.body.append($('toast'));
  const n = edit, t = typed();
  if (!n) return;
  if (n.isNew) {
    if (t.title) {
      const now = Date.now();
      save({ id: crypto.randomUUID(), player: n.player, kind: 'notes', ...t, created: now, updated: now });
      keepDraft(n.player, '', '');
    } else if (t.text && n.player === player && tab === 'notes') toast('Kept as a draft. It needs a title.', 'Open', () => { if (player === n.player && tab === 'notes') openNew(); });
  } else if (t.title || t.text) {
    flush();
    renameLinks(edit, n.was);             // once, with the final title
  }
  else remove(n);                       // emptied note: deleted, with Undo
  edit = null;
});
