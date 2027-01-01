// The first screen: choose, add, edit or delete a character.

/* ---------- players ---------- */
let players = new Map(), known = false;   // known: the saved list has really been read
const watchPlayers = () => {
  const late = setTimeout(() => { $('pstate').textContent = "Your characters can't be reached yet. Still trying…"; }, 10000);
  db.collection(`${root}/players`).onSnapshot(snap => {
    players = new Map(snap.docs.map(d => {
      const v = d.data();
      return [d.id, { id: d.id, name: String(v.name ?? ''), campaign: String(v.campaign ?? ''), created: v.created || 0 }];
    }));
    if (!snap.metadata.fromCache) { known = true; clearTimeout(late); }
    if (known && typing) { openForm(typing.id, typing); typing = null; }
    drawPlayers();
    route();
  }, () => {
    clearTimeout(late);
    $('pstate').textContent = 'Your characters stopped updating. Reload the page to try again.';
  });
};

let typing = null;                        // a half-filled form carried over a page update
let form = null;                          // null, or { id } with id null for a new player
const drawPlayers = () => {
  const all = [...players.values()].sort((a, b) => a.created - b.created);
  if (known && !all.length && !form) openForm(null);
  if (form?.id && known && !players.has(form.id)) form = null;
  $('pstate').textContent = offline ? `Characters ${WHERE}`
    : known || all.length ? '' : $('pstate').textContent;
  $('list').hidden = !!form || !all.length;
  $('pform').hidden = !form;
  $('pcancel').hidden = !all.length;
  $('players').replaceChildren(...all.map(p => {
    const li = document.createElement('li');
    li.innerHTML = '<a><b></b><span></span></a><button type="button" class="pedit"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19zM14 6.500l3.500 3.500"/></svg></button>';
    li.querySelector('a').href = `#${p.id}-sheet`;
    li.querySelector('b').textContent = p.name;
    li.querySelector('span').textContent = p.campaign;
    const edit = li.querySelector('.pedit');
    edit.setAttribute('aria-label', `Edit ${p.name}, ${p.campaign}`);
    edit.onclick = () => { openForm(p.id); drawPlayers(); $('pftitle').focus(); };
    return li;
  }));
};
const openForm = (id, fill) => {
  const p = players.get(id);
  form = { id: p ? id : null };
  $('pftitle').textContent = p ? 'Edit character' : 'New character';
  $('pname').value = (fill || p)?.name || '';
  $('pcamp').value = (fill || p)?.campaign || '';
  $('pname-err').hidden = $('pcamp-err').hidden = $('pdelask').hidden = true;
  $('psave').textContent = p ? 'Save' : 'Create character';
  $('psave').disabled = false;
  $('pdelbox').hidden = !p;
  $('pdel').textContent = 'Delete character';
  $('pdel').disabled = false;
  if (p) listFor(id);                     // so that Delete can say how many notes go too
};
const closeForm = () => { form = null; drawPlayers(); $('pnew').focus(); };
$('pnew').onclick = () => { openForm(null); drawPlayers(); $('pname').focus(); };
$('pcancel').onclick = closeForm;
$('pname').oninput = () => { $('pname-err').hidden = true; };
$('pcamp').oninput = () => { $('pcamp-err').hidden = true; };
$('pform').addEventListener('submit', async e => {
  e.preventDefault();
  const name = $('pname').value.trim(), campaign = $('pcamp').value.trim();
  $('pname-err').hidden = !!name;
  $('pcamp-err').hidden = !!campaign;
  if (!name || !campaign) return (name ? $('pcamp') : $('pname')).focus();
  const old = players.get(form.id);
  // The very first player takes the id "players", and with it the notes written
  // under Notes for Players before the app had separate players.
  const id = old ? old.id : players.size ? 'p' + crypto.randomUUID().replaceAll('-', '') : 'players';
  const data = { name, campaign, created: old ? old.created : Date.now() };
  $('psave').disabled = true;
  try { await db.doc(`${root}/players/${id}`).set(data); } catch {
    $('psave').disabled = false;
    return toast("Couldn't save the character.", 'Try again', () => $('pform').requestSubmit(), true);
  }
  players.set(id, { id, ...data });
  if (old) closeForm();
  else { form = null; drawPlayers(); location.hash = id + '-sheet'; }
});
$('pdel').onclick = async () => {
  const p = players.get(form?.id), l = p && listFor(p.id);
  if (!p) return;
  if (!allReady(l)) return toast("This character's notes are still loading.", 'Try again', () => $('pdel').click());
  const count = (n, one) => n ? [`${n} ${one}${n > 1 ? 's' : ''}`] : [];
  const all = [p.name, ...count(l.notes.size, 'note'), ...count(l.npcs.size, 'NPC'), ...count(l.places.size, 'place'), ...count(l.items.size, 'item')];
  const what = all.length > 2 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all.join(' and ');
  if ($('pdelask').hidden) {
    $('pdelask').textContent = `Delete ${what}? This can't be undone.`;
    $('pdelask').hidden = false;
    $('pdel').textContent = 'Yes, delete';
    $('pdel').scrollIntoView({ block: 'end' });
    return;
  }
  $('pdel').disabled = true;
  try {
    for (const note of [...l.notes.values(), ...l.npcs.values(), ...l.places.values(), ...l.items.values()]) await write(note, true);
    await db.doc(`${root}/${p.id}-purse/coins`).delete();
    for (const kind of ['folders', 'npcfolders', 'placefolders']) for (const f of [...l[kind].keys()]) await db.doc(`${root}/${p.id}-${kind}/${f}`).delete();
    await clearSheet(p.id);
    await db.doc(`${root}/players/${p.id}`).delete();
  } catch {
    $('pdel').disabled = false;
    return toast("Couldn't delete the character.", 'Try again', () => $('pdel').click(), true);
  }
  keepDraft(p.id, '', '');
  $('toast').hidden = true;
  players.delete(p.id);
  form = null;
  drawPlayers();
  ($('pform').hidden ? $('pnew') : $('pname')).focus();
};
