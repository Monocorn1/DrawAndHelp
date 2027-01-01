// Open PDF: the pages of the sheet, with zoom.

/* the pages themselves: drag to move, pinch, double tap or the buttons to zoom */
let zoom = 1;
const setZoom = (to, x = innerWidth / 2, y = innerHeight / 2) => {
  const pan = $('vpan'), was = zoom;
  zoom = Math.min(6, Math.max(1, to));
  const left = (pan.scrollLeft + x) * zoom / was - x, top = (pan.scrollTop + y) * zoom / was - y;
  $('vpages').style.width = pan.clientWidth * zoom + 'px';
  pan.scrollTo(left, top);
  $('vout').disabled = zoom === 1;
  $('vin').disabled = zoom === 6;
};
$('sopen').onclick = () => {
  const { pages } = sheets[player];
  $('vpages').replaceChildren(...pages.map((p, i) => { const img = new Image(p.w, p.h); img.alt = `Page ${i + 1} of ${pages.length}`; img.decoding = 'async'; img.src = p.src; return img; }));
  $('viewer').showModal();
  zoom = 1;
  setZoom(1);
  $('vpan').scrollTo(0, 0);
  $('vpan').focus({ preventScroll: true });
};
$('vin').onclick = () => setZoom(zoom * 1.5);
$('vout').onclick = () => setZoom(zoom / 1.5);
$('vclose').onclick = () => $('viewer').close();
$('viewer').addEventListener('close', () => $('vpages').replaceChildren());
$('vpan').addEventListener('dblclick', e => setZoom(zoom > 1.2 ? 1 : 2.5, e.clientX, e.clientY));
addEventListener('resize', () => { if ($('viewer').open) setZoom(zoom); });
let pinch = null;
const spread = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
$('vpan').addEventListener('touchstart', e => { pinch = e.touches.length === 2 ? { from: spread(e.touches), zoom } : null; }, { passive: true });
$('vpan').addEventListener('touchmove', e => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  setZoom(pinch.zoom * spread(e.touches) / pinch.from, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
}, { passive: false });
$('vpan').addEventListener('touchend', () => { pinch = null; });
