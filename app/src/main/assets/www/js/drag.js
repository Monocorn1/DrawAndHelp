// Drag a card to another folder.

/* ---------- drag a card to another folder: hold it on a phone, or just pull it with a mouse ---------- */
const moveCard = (x, to) => {
  if (to !== folderOf(lists[x.player], x)) save({ ...x, folder: to === UN ? null : to });
};
let drag = null, skipClick = false;
const aim = () => {
  const el = document.elementFromPoint(drag.x, drag.y)?.closest('.folder') || null;
  if (el === drag.over) return;
  drag.over?.classList.remove('over');
  drag.over = el;
  el?.classList.add('over');
};
const lift = () => {
  const box = drag.li.getBoundingClientRect();
  drag.lifted = true;
  drag.ghost = drag.li.cloneNode(true);
  drag.ghost.className = 'ghost ' + (drag.kind === 'notes' ? 'stick' : 'info');
  drag.ghost.setAttribute('aria-hidden', 'true');
  drag.ghost.style.width = box.width + 'px';
  drag.dx = drag.x - box.left;
  drag.dy = drag.y - box.top;
  $(drag.kind).append(drag.ghost);
  drag.li.classList.add('lifted');
  document.body.classList.add('dragging');
  const step = () => {
    if (!drag?.lifted) return;
    // near the top or bottom edge, the page scrolls along
    const by = drag.y < 70 ? -9 : drag.y > innerHeight - 130 ? 9 : 0;
    if (by) scrollBy(0, by);
    drag.ghost.style.left = drag.x - drag.dx + 'px';
    drag.ghost.style.top = drag.y - drag.dy + 'px';
    aim();
    requestAnimationFrame(step);
  };
  step();
};
const endDrag = drop => {
  const d = drag;
  if (!d) return;
  if (d.lifted && drop) aim();
  drag = null;
  clearTimeout(d.hold);
  if (!d.lifted) return;
  d.ghost.remove();
  d.li.classList.remove('lifted');
  d.over?.classList.remove('over');
  document.body.classList.remove('dragging');
  skipClick = true;                       // letting go must not also open the note
  setTimeout(() => { skipClick = false; }, 60);
  const x = lists[player]?.[d.kind].get(d.li.dataset.key.split('/')[1]);
  if (drop && x && d.over) moveCard(x, d.over.dataset.id);
};
const grab = kind => e => {
  const li = e.target.closest('li');
  if (!li || drag || e.button || e.target.closest('.del')) return;
  drag = { kind, li, id: e.pointerId, touch: e.pointerType !== 'mouse', x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY };
  if (drag.touch) drag.hold = setTimeout(lift, 320);
};
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (drag.lifted) return;
  const far = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
  if (drag.touch ? far > 10 : far > 6) drag.touch ? endDrag() : lift();   // a quick swipe scrolls the page
});
addEventListener('pointerup', e => { if (drag?.id === e.pointerId) endDrag(true); });
addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) endDrag(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && drag) endDrag(); });
for (const b of Object.values(BOARDS)) {
  const box = $(b.box);
  box.addEventListener('pointerdown', grab(b.kind));
  // While a card is held, the finger moves the card, not the page.
  box.addEventListener('touchmove', e => { if (drag?.lifted) e.preventDefault(); }, { passive: false });
  box.addEventListener('contextmenu', e => { if (drag?.touch || e.pointerType === 'touch') e.preventDefault(); });
  box.addEventListener('dragstart', e => e.preventDefault());
  box.addEventListener('click', e => { if (skipClick) { e.preventDefault(); e.stopPropagation(); } }, true);
}
