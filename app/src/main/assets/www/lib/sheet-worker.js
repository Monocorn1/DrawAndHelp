// Runs the sheet reader beside the page, so the app stays usable. index.html joins this file
// with ocr-core.js and sheet-reader.js and hands over the language data: nothing is downloaded.
'use strict';
const ALLOW = { number: '0123456789+-−', size: '0123456789STML', potency: 'MARIPWEAKVGSTRON<0123456789-' };
const startOcr = async lang => {
  const M = await TesseractCore({ print() {}, printErr() {} });
  M.FS.writeFile('/eng.traineddata', new Uint8Array(lang));
  const api = new M.TessBaseAPI();
  if (api.Init('/', 'eng', 1)) throw new Error('OCR did not start');
  const put = ({ w, h, g }) => {
    const head = new TextEncoder().encode(`P5\n${w} ${h}\n255\n`), all = new Uint8Array(head.length + g.length);
    all.set(head);
    all.set(g, head.length);
    M.FS.writeFile('/input', all);
    if (api.SetImageFile(1, 0) === 1) throw new Error('picture not read');
  };
  return {
    words(c, mode) {
      const pad = 12, w = c.w + pad * 2, h = c.h + pad * 2, g = new Uint8Array(w * h).fill(255);
      for (let y = 0; y < c.h; y++) g.set(c.g.subarray(y * c.w, (y + 1) * c.w), (y + pad) * w + pad);
      put({ w, h, g });
      api.SetVariable('tessedit_char_whitelist', '');
      api.SetPageSegMode(mode);
      api.Recognize(null);
      return api.GetTSVText(0).split('\n').map(l => l.split('\t')).filter(f => f[0] === '5')
        .map(f => ({ line: +f[2] * 1e6 + +f[3] * 1e3 + +f[4], x: +f[6] - pad, y: +f[7] - pad, w: +f[8], h: +f[9], text: f[11] || '' }));
    },
    // enlarged, with a white margin
    small(c, kind) {
      const k = Math.max(1, Math.min(3, 44 / c.h)), pad = 24, w = Math.round(c.w * k) + pad * 2, h = Math.round(c.h * k) + pad * 2, g = new Uint8Array(w * h).fill(255);
      for (let y = 0; y < h - pad * 2; y++) for (let x = 0; x < w - pad * 2; x++) g[(y + pad) * w + x + pad] = c.g[Math.min(c.h - 1, Math.floor(y / k)) * c.w + Math.min(c.w - 1, Math.floor(x / k))];
      put({ w, h, g });
      api.SetVariable('tessedit_char_whitelist', ALLOW[kind] || '');
      for (const mode of [7, 10, 13]) {
        api.SetPageSegMode(mode);
        api.Recognize(null);
        const text = api.GetUTF8Text().trim();
        if (text) return text;
      }
      return '';
    }
  };
};
self.onmessage = async e => {
  const { pages, lang } = e.data;
  try {
    const ocr = await startOcr(lang);
    const sheet = await readSheet(pages.map((p, i) => () => { pages[i] = null; return p; }), ocr, (page, part) => self.postMessage({ page, part }));
    self.postMessage({ sheet });
  } catch (x) { self.postMessage({ error: String(x && x.message || x) }); }
};
