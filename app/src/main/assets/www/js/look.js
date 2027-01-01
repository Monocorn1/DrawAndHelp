// Text size, font and theme.
// Applied before the page draws, so it never flashes in another look. Kept on this device.
const SIZES = [80, 90, 100, 110, 120, 130, 140, 150, 160, 170];
const PLAIN = { size: 100, font: 'fantasy', theme: 'night' };
const look = { ...PLAIN };
const showLook = () => {
  const h = document.documentElement;
  h.dataset.font = look.font;
  h.dataset.theme = look.theme;
  h.style.setProperty('--size', look.size / 100);
  const css = getComputedStyle(h);   // in the Android app, the system bars match the theme
  window.NoterBars?.set(css.getPropertyValue('--bg').trim(), css.getPropertyValue('--card').trim());
};
try {
  const v = JSON.parse(localStorage.getItem('drawandhelp-look')) || {};
  if (SIZES.includes(v.size)) look.size = v.size;
  if (['fantasy', 'book', 'pen'].includes(v.font)) look.font = v.font;
  if (['tavern', 'wine', 'forest', 'night'].includes(v.theme)) look.theme = v.theme;
} catch {}
showLook();
