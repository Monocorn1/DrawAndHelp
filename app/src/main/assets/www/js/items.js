// Items: coins and things carried.

/* ---------- Items: coins and things carried ---------- */
const COINS = [['copper', 'Copper', '#c57a46'], ['silver', 'Silver', '#c6ccd6'], ['gold', 'Gold', '#efbe45']];
let purse = null, purseTimer = null;               // { who, play, waiting }
const keepPurse = mine => {
  mine.waiting = true;
  clearTimeout(purseTimer);
  purseTimer = setTimeout(async () => {
    try { await db.doc(`${root}/${mine.who}-purse/coins`).set({ ...mine.play }); mine.waiting = false; }
    catch { toast("Couldn't save your coins.", 'Try again', () => keepPurse(mine), true); }
  }, 300);
};
const drawItems = () => {
  const l = listFor(player), box = $('coins'), saved = l.purse.get('coins') || { copper: 0, silver: 0, gold: 0 };
  box.hidden = !l.got.purse;
  if (l.got.purse && (purse?.who !== player || (!purse.waiting && !box.contains(document.activeElement) && COINS.some(([k]) => purse.play[k] !== saved[k])))) {
    const mine = purse = { who: player, play: Object.fromEntries(COINS.map(([k]) => [k, saved[k]])), waiting: false };
    box.replaceChildren(...COINS.map(([k, name, color]) => {
      const row = counter(player, name, '', k, 0, { max: 9999999, play: mine.play, live: {}, keep: () => keepPurse(mine) }), dot = make('span', 'coin');
      dot.style.background = color;
      row.querySelector('b').prepend(dot);
      return row;
    }));
  }
  const old = new Map([...$('things').children].map(li => [li.dataset.key, li]));
  fillList($('things'), [...l.items.values()].sort(byName), old, false);
  old.forEach(li => li.remove());
  say('istate', message(l, 'Items', l.items.size ? null : l.ready.items ? 'No items yet.' : 'Loading your items…'));
  $('addi').disabled = !db || l.error;
};
onCard($('things'));
