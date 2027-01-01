// The bottom bar, More, which tab is open, and the Back button.

/* ---------- More: the tabs that don't fit the bar ---------- */
const openMore = on => {
  $('rest').hidden = $('shade').hidden = !on;
  $('more').setAttribute('aria-expanded', on);
};
$('more').onclick = () => openMore($('rest').hidden);
$('shade').onclick = () => openMore(false);
$('rest').addEventListener('click', e => { if (e.target.closest('a')) openMore(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('rest').hidden) { openMore(false); $('more').focus(); } });
// While one of them is open, its picture and name stand in for More.
const markMore = () => {
  const on = $('rest').querySelector('[aria-current]');
  $('more').classList.toggle('on', !!on);
  $('more').querySelector('path').setAttribute('d', on ? on.querySelector('path').getAttribute('d') : 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z');
  $('more').querySelector('span').textContent = on ? on.textContent.trim() : 'More';
  if (on) $('more').setAttribute('aria-label', `More tabs, ${on.textContent.trim()} is open`); else $('more').removeAttribute('aria-label');
};

/* ---------- views: each has its own address, e.g. #<player>-npc ---------- */
const place = () => {
  const [p, t] = location.hash.slice(1).split('-');
  return players.has(p) && Object.hasOwn(tabs, t || '') ? [p, t] : [null, null];
};
// After the players change: move only if the open one appeared or is gone.
const route = () => {
  const [p, t] = place();
  if (p !== player || t !== tab) { if (p || known) show(); }
};
const show = moved => {
  const [p, t] = place(), from = player;
  if ($('editor').open) $('editor').close();
  for (const id of ['peek', 'viewer', 'sdlg', 'fdlg', 'fdrop', 'ndlg']) if ($(id).open) $(id).close();
  endDrag();
  $('start').hidden = !!p;
  $('inside').hidden = !p;
  player = p;
  tab = t;
  if (!p) {
    if (moved && from) { form = null; drawPlayers(); scrollTo(0, 0); $('pnew').focus({ preventScroll: true }); }
    return;
  }
  $('notes').hidden = tab !== 'notes';
  $('options').hidden = tab !== 'options';
  $('npcs').hidden = tab !== 'npc';
  $('sheet').hidden = tab !== 'sheet';
  $('combat').hidden = tab !== 'combat';
  $('places').hidden = tab !== 'places';
  $('items').hidden = tab !== 'items';
  for (const a of document.querySelectorAll('nav a')) {
    a.href = `#${player}-${a.dataset.tab}`;
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  openMore(false);
  markMore();
  redraw();
  if (moved) scrollTo(0, 0);
  if (moved) $({ sheet: 'stitle', combat: 'ctitle', notes: 'ntitle', npc: 'npctitle', places: 'ltitle', items: 'ititle', options: 'otitle' }[tab]).focus({ preventScroll: true });
  if (goal) reveal();
};

// The Android app's Back button: true means it was handled here.
window.noterBack = () => {
  if (pick) { closePick(); return true; }
  if (player && !$('rest').hidden) { openMore(false); return true; }
  if ($('peek').open) { $('peek').close(); return true; }
  if ($('editor').open) { $('editor').close(); return true; }
  if ($('ndlg').open) { itemLeave(); return true; }
  for (const id of ['viewer', 'sdlg', 'fdlg', 'fdrop']) if ($(id).open) { $(id).close(); return true; }
  if (player) { location.hash = 'start'; return true; }
  if (form && players.size) { closeForm(); return true; }
  return false;
};
