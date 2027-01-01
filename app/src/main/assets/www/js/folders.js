// Add, rename or delete a folder.

/* ---------- add, rename or delete a folder ---------- */
let folder = null, board = null;
const openFolder = (b, f) => {
  board = b;
  folder = f || null;
  $('fdtitle').textContent = f ? 'Edit folder' : 'New folder';
  $('fsave').textContent = f ? 'Save' : 'Add folder';
  $('fname').value = f ? f.name : '';
  $('fname-err').hidden = true;
  $('fdlg').showModal();
  $('fname').focus();
};
const saveFolder = (b, who, f) => db.doc(`${root}/${who}-${b.folders}/${f.id}`).set({ name: f.name, created: f.created })
  .catch(() => toast("Couldn't save the folder.", 'Try again', () => saveFolder(b, who, f), true));
// Only the folder goes: its cards keep its id, so Undo brings them back into it.
const dropFolder = (b, who, f) => db.doc(`${root}/${who}-${b.folders}/${f.id}`).delete().then(
  () => toast('Folder deleted.', 'Undo', () => saveFolder(b, who, f)),
  () => toast("Couldn't delete the folder.", 'Try again', () => dropFolder(b, who, f), true));
$('fname').oninput = () => { $('fname-err').hidden = true; };
$('fcancel').onclick = () => $('fdlg').close();
const askDrop = (b, f) => {
  board = b;
  folder = f;
  $('fask').textContent = `Are you sure you want to delete the folder ${f.name}?`;
  onYes = () => { $(b.addf).focus({ preventScroll: true }); dropFolder(b, player, f); };
  $('fkeep').textContent = `Its ${KIND[b.kind].many} will move to Unassigned.`;
  $('fkeep').hidden = ![...lists[player][b.kind].values()].some(x => x.folder === f.id);
  $('fdrop').showModal();
};
$('fno').onclick = () => $('fdrop').close();
let onYes = null;
$('fyes').onclick = () => { $('fdrop').close(); onYes(); };
$('fform').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('fname').value.trim();
  $('fname-err').hidden = !!name;
  if (!name) return $('fname').focus();
  $('fdlg').close();
  saveFolder(board, player, folder ? { ...folder, name } : { id: crypto.randomUUID(), name, created: Date.now() });
});
