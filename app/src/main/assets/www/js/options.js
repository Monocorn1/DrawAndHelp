// Options: text size, font and theme.

/* ---------- options: text size, font and theme ---------- */
const markLook = () => {
  for (const b of document.querySelectorAll('[data-look]')) b.setAttribute('aria-pressed', look[b.dataset.look] === b.value);
  $('osize').textContent = look.size + '%';
  $('smaller').disabled = look.size === SIZES[0];
  $('larger').disabled = look.size === SIZES.at(-1);
};
const setLook = o => {
  Object.assign(look, o);
  try { localStorage.setItem('drawandhelp-look', JSON.stringify(look)); } catch {}
  showLook();
  markLook();
};
const resize = by => setLook({ size: SIZES[SIZES.indexOf(look.size) + by] ?? look.size });
$('smaller').onclick = () => resize(-1);
$('larger').onclick = () => resize(1);
$('oreset').onclick = () => setLook(PLAIN);
for (const b of document.querySelectorAll('[data-look]')) b.onclick = () => setLook({ [b.dataset.look]: b.value });
markLook();
