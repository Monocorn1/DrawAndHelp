// Small helpers every other file uses, the open character and tab, and the message at the bottom.

const $ = id => document.getElementById(id);
const tabs = {
  sheet: ['Sheet'],
  notes: ['Notes'],
  npc: ['NPCs'],
  places: ['Places'],
  combat: ['Combat'],
  items: ['Items'],
  options: ['Options']
};
let player = null, tab = null;            // the open player's id, and the tab

const make = (tag, cls, ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids.filter(k => k !== null && k !== undefined && k !== '')); return el; };

const icon = d => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

const say = (id, msg) => { if ($(id).textContent !== msg) $(id).textContent = msg; };

/* ---------- message with one action ---------- */
let toastTimer;
const toast = (msg, label, act, stay) => {
  clearTimeout(toastTimer);
  $('tmsg').textContent = msg;
  $('tact').textContent = label;
  $('tact').onclick = () => { $('toast').hidden = true; act(); };
  // An open dialog covers the page, so the message moves into it.
  ($('editor').open ? $('editor') : document.body).append($('toast'));
  $('toast').hidden = false;
  if (!stay) toastTimer = setTimeout(() => { $('toast').hidden = true; }, 8000);
};
