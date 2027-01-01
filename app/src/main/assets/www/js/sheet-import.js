// Import a Draw Steel sheet from a PDF, load it and delete it.

/* ---------- the character sheet ----------
   A Forge Steel PDF holds pictures of its pages. They are kept for Open PDF, and read on
   the device (lib/sheet-reader.js) into the sections shown here. */
const WIDE = 1700, SHARP = 2550, PART = 180000, MOST = 20;   // stored and read width, characters per stored part, pages
const sheets = {};                                 // player -> { state, name, stamp, pages: [{ w, h, src }], data, play }
const sheetAt = who => db.collection(`${root}/${who}-sheet`);
const sheetDoc = (who, id) => db.doc(`${root}/${who}-sheet/${id}`);
const loadSheet = async who => {
  const mine = sheets[who] = { state: 'loading', pages: [] };
  try {
    const docs = new Map((await sheetAt(who).get()).docs.map(d => [d.id, d.data()])), info = docs.get('info');
    if (sheets[who] !== mine) return;
    if (!info) mine.state = 'none';
    else {
      mine.name = String(info.name);
      mine.stamp = info.stamp;
      mine.pages = info.pages.map((p, i) => {
        const parts = Array.from({ length: p.parts }, (_, j) => docs.get(`${info.stamp}-${i}-${j}`)?.data);
        if (parts.some(x => typeof x !== 'string')) throw new Error('part missing');
        return { w: p.w, h: p.h, src: parts.join('') };
      });
      const data = docs.get(info.stamp + '-data');
      mine.data = data ? JSON.parse(data.json) : null;
      mine.play = { ...docs.get('play') };
      mine.state = 'ready';
    }
  } catch { mine.state = 'failed'; }
  drawSheet();
};
const drawSheet = () => {
  if (!player || (tab !== 'sheet' && tab !== 'combat')) return;
  if (db && !sheets[player]) loadSheet(player);
  const it = sheets[player] || { state: 'loading', pages: [] }, box = $('sbody'), has = it.state === 'ready';
  $('simport').hidden = has && !!it.data;
  $('simport').disabled = !db || !!importing || it.state === 'loading';
  $('sopen').hidden = $('sdel').hidden = !has;
  $('sdel').disabled = !!importing;
  say('sstate', offline ? `Sheets ${WHERE}` : importing ? importing
    : it.state === 'loading' ? 'Loading your sheet…'
    : it.state === 'failed' ? "Your sheet can't be opened. Import it again."
    : !has ? 'Choose the PDF of your Draw Steel hero, saved from Forge Steel.'
    : it.data ? '' : "Only this sheet's PDF is saved. Import it again to see it here.");
  say('cstate', offline ? `Sheets ${WHERE}` : importing ? importing
    : it.state === 'loading' ? 'Loading your sheet…' : has && it.data ? '' : 'Your Stamina, conditions and abilities show here once you import your sheet in the Sheet tab.');
  $('cgo').hidden = !db || !!importing || it.state === 'loading' || (has && !!it.data);
  $('cgo').href = `#${player}-sheet`;
  if (box.of === it && box.data === it.data) return;
  box.of = it;
  box.data = it.data;
  const view = has && it.data ? sheetView(player, it) : { sheet: [], combat: [] };
  box.replaceChildren(...view.sheet);
  $('cbody').replaceChildren(...view.combat);
};

/* importing and reading */
let importing = '', pdf = null;                    // what is being done now; the PDF reader, loaded on first use
const progress = text => { importing = text; drawSheet(); return new Promise(ok => setTimeout(ok, 30)); };
const grayOf = canvas => {
  const { width: w, height: h } = canvas, px = canvas.getContext('2d').getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
  for (let i = 0, k = 0; i < g.length; i++, k += 4) g[i] = (px[k] * 299 + px[k + 1] * 587 + px[k + 2] * 114) / 1000;
  return { w, h, g };
};
const freeCanvas = c => { c.width = c.height = 0; };   // gives the memory back at once
const canvasOf = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const wideFor = (w, h) => w > h ? SHARP * 11 / 8.5 : SHARP;    // landscape sheets use the same size of letters
const readPdf = async file => {
  pdf ||= await (async () => {
    await import('../lib/pdf-worker.js');            // found by the reader, so no separate worker is needed
    return import('../lib/pdf.js');
  })();
  const doc = await pdf.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  try {
    const meta = await doc.getMetadata().catch(() => null), count = Math.min(doc.numPages, MOST), pages = [], grays = [];
    for (let i = 1; i <= count; i++) {
      await progress(`Opening page ${i} of ${count}…`);
      const page = await doc.getPage(i), one = page.getViewport({ scale: 1 }), view = page.getViewport({ scale: wideFor(one.width, one.height) / one.width });
      const big = canvasOf(view.width, view.height);
      await page.render({ canvasContext: big.getContext('2d', { willReadFrequently: true }), viewport: view, background: '#fff' }).promise;
      grays.push(grayOf(big));
      const k = WIDE / SHARP, small = canvasOf(big.width * k, big.height * k), ctx = small.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(big, 0, 0, small.width, small.height);
      let src = small.toDataURL('image/webp', .85);
      if (!src.startsWith('data:image/webp')) src = small.toDataURL('image/jpeg', .85);
      pages.push({ w: small.width, h: small.height, src });
      freeCanvas(big);
      freeCanvas(small);
      page.cleanup();
    }
    return { name: (meta?.info?.Title || '').trim() || file.name.replace(/\.pdf$/i, '') || 'Sheet', pages, grays };
  } finally { doc.destroy(); }
};
// Resolves with the sheet, or null when it isn't a hero sheet this can read.
const readText = async grays => {
  const get = async (name, how) => { const a = await fetch('./lib/' + name); if (!a.ok) throw new Error(name); return a[how](); };
  await progress('Getting ready to read…');
  const [lang, ...code] = await Promise.all([get('ocr-eng.bin', 'arrayBuffer'), get('ocr-core.js', 'text'), get('sheet-reader.js', 'text'), get('sheet-worker.js', 'text')]);
  const url = URL.createObjectURL(new Blob([code.join('\n;\n')], { type: 'text/javascript' })), worker = new Worker(url), count = grays.length;
  try {
    const sheet = await new Promise((done, fail) => {
      worker.onmessage = ({ data }) => data.sheet ? done(data.sheet) : data.error ? fail(new Error(data.error))
        : progress(`Reading page ${data.page + 1} of ${count}… ${Math.round((data.page + data.part) / count * 100)}%`);
      worker.onerror = e => fail(new Error(e.message));
      worker.postMessage({ pages: grays, lang }, [lang, ...grays.map(p => p.g.buffer)]);
    });
    return sheet.stats?.stamina || sheet.abilities.length ? sheet : null;
  } finally { worker.terminate(); URL.revokeObjectURL(url); }
};
const clearSheet = async (who, keep) => {
  const old = (await sheetAt(who).get()).docs.map(d => d.id).filter(id => !keep || (id !== 'info' && !id.startsWith(keep)));
  for (const id of old.sort((a, b) => (b === 'info') - (a === 'info'))) await sheetDoc(who, id).delete();
};
const keepData = (who, stamp, data) => sheetDoc(who, stamp + '-data').set({ json: JSON.stringify(data) });
const importSheet = async file => {
  const who = player;
  let step = 'open';
  try {
    await progress('Opening the PDF…');
    const it = await readPdf(file), stamp = 's' + Date.now().toString(36), name = it.name.slice(0, 120);
    let data = null, failed = false;
    try { data = await readText(it.grays); } catch { failed = true; }
    step = 'save';
    const pages = [];
    for (const [i, p] of it.pages.entries()) {
      await progress(`Saving page ${i + 1} of ${it.pages.length}…`);
      const parts = Math.ceil(p.src.length / PART);
      for (let j = 0; j < parts; j++) await sheetDoc(who, `${stamp}-${i}-${j}`).set({ data: p.src.slice(j * PART, (j + 1) * PART) });
      pages.push({ w: p.w, h: p.h, parts });
    }
    if (data) await keepData(who, stamp, data);
    await sheetDoc(who, 'info').set({ name, stamp, pages, created: Date.now() });
    sheets[who] = { state: 'ready', name, stamp, pages: it.pages, data, play: {} };
    clearSheet(who, stamp).catch(() => {});         // leftovers of an interrupted import; harmless if this fails
    if (!data) toast(failed ? "The sheet was saved, but reading it didn't work." : 'This is not a Forge Steel hero sheet, so only its PDF was saved.', 'OK', () => {}, true);
  } catch (e) {
    const why = step === 'save' ? "The sheet couldn't be saved on this device."
      : e?.name === 'PasswordException' ? 'This PDF is locked with a password.'
      : e?.name === 'InvalidPDFException' ? "This file isn't a PDF, or it's damaged."
      : "This PDF couldn't be opened.";
    toast(why, 'Choose another', () => { if (player === who && tab === 'sheet') $('sfile').click(); }, true);
  }
  importing = '';
  drawSheet();
};
$('simport').onclick = () => $('sfile').click();
$('sfile').onchange = () => {
  const file = $('sfile').files[0];
  $('sfile').value = '';                            // so that the same file can be chosen again
  if (!file || importing) return;
  $('toast').hidden = true;
  importSheet(file);
};
$('sdel').onclick = () => {
  const who = player;
  $('fask').textContent = `Are you sure you want to delete the sheet ${sheets[who].name}?`;
  $('fkeep').textContent = 'Its changes and counted values go too. The PDF file itself stays where it is.';
  $('fkeep').hidden = false;
  onYes = () => clearSheet(who).then(() => { sheets[who] = { state: 'none', pages: [] }; drawSheet(); $('simport').focus(); },
    () => { toast("Couldn't delete the sheet.", 'Try again', onYes, true); });
  $('fdrop').showModal();
};
