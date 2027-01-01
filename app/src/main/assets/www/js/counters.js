// Values that change during a game: counters, damage, healing, Recoveries, casting and conditions.

/* values that change during a game */
let playTimer = null;
const keepPlay = who => {
  clearTimeout(playTimer);
  playTimer = setTimeout(async () => {
    const it = sheets[who];
    if (!it?.play || it.saving) { if (it?.play) keepPlay(who); return; }
    it.saving = true;
    try { await sheetDoc(who, 'play').set(it.play); } catch { toast("Couldn't save the change.", 'Try again', () => keepPlay(who), true); }
    it.saving = false;
  }, 300);
};
const counter = (who, name, note, key, start, { min = 0, max = 999, seen, play = sheets[who].play, live = sheets[who].live ||= {}, keep = () => keepPlay(who) } = {}) => {
  const input = make('input'), set = v => {
    play[key] = Math.min(max, Math.max(min, Math.round(v) || 0));
    input.value = play[key];
    seen?.(play[key]);
    keep();
  };
  const now = play[key] ?? start;
  live[key] = { get: () => play[key] ?? start, set };
  Object.assign(input, { type: 'number', inputMode: min < 0 ? 'text' : 'numeric', value: now });
  input.setAttribute('aria-label', name);
  input.onchange = () => set(+input.value);
  input.onfocus = () => input.select();
  const step = (by, sign, word) => { const b = make('button', '', sign); b.type = 'button'; b.setAttribute('aria-label', `${word} ${name}`); b.onclick = () => set(+input.value + by); return b; };
  seen?.(now);
  return make('div', 'count', make('div', '', make('b', '', name), note ? make('small', '', note) : null), make('div', 'step', step(-1, '−', 'Less'), input, step(1, '+', 'More')));
};
/* buttons that change several values at once; each can be undone */
const act = (who, change) => {
  const { live } = sheets[who], before = Object.entries(live).map(([k, v]) => [k, v.get()]), said = change(live);
  if (!said) return;
  toast(said, 'Undo', () => before.forEach(([k, v]) => { if (sheets[who].live[k].get() !== v) sheets[who].live[k].set(v); }));
};
const refuse = text => toast(text, 'OK', () => {});
const healTo = (now, by, top) => top ? Math.max(now, Math.min(top, now + by)) : now + by;   // never above the maximum
const hitRow = (who, top) => {
  const input = make('input'), go = (name, change) => {
    const b = make('button', '', name);
    b.type = 'button';
    b.onclick = () => {
      const by = Math.floor(+input.value);
      if (!(by > 0)) return input.focus();
      act(who, live => change(live, by));
      input.value = '';
      input.blur();
    };
    return b;
  };
  Object.assign(input, { type: 'number', inputMode: 'numeric', min: 1, placeholder: 'Amount' });
  input.setAttribute('aria-label', 'Damage or healing amount');
  return make('div', 'hit', input,
    go('Damage', (live, by) => {                    // temporary Stamina goes first
      const soak = Math.min(live.temporary.get(), by);
      if (soak) live.temporary.set(live.temporary.get() - soak);
      if (by > soak) live.stamina.set(live.stamina.get() - by + soak);
      return `Took ${by} damage${soak ? `, ${soak} of it from temporary Stamina` : ''}.`;
    }),
    go('Heal', (live, by) => {
      const was = live.stamina.get(), to = healTo(was, by, top);
      if (to === was) return refuse('Stamina is already full.');
      live.stamina.set(to);
      return `Healed ${to - was} Stamina.`;
    }));
};
const useRecovery = (who, value, top) => {
  const b = make('button', 'use', 'Use');
  b.type = 'button';
  b.setAttribute('aria-label', 'Use a Recovery');
  b.onclick = () => act(who, live => {
    const was = live.stamina.get(), to = healTo(was, value, top);
    if (live.recoveries.get() < 1) return refuse('You have no Recoveries left.');
    if (!value) return refuse('The Recovery value is missing. Add it with Edit.');
    if (to === was) return refuse('Stamina is already full.');
    live.recoveries.set(live.recoveries.get() - 1);
    live.stamina.set(to);
    return `Used a Recovery: ${to - was} Stamina back.`;
  });
  return b;
};
const castButton = (who, a) => {
  const cost = parseInt(a.cost, 10);
  if (!cost) return null;
  const b = make('button', 'cast', 'Cast');
  b.type = 'button';
  b.onclick = () => act(who, live => {
    const name = sheets[who].data.stats.resource || 'heroic resource', has = live.resource.get();
    if (has < cost) return refuse(`Can't cast ${a.name}: it costs ${cost} ${name} and you have ${has}.`);
    live.resource.set(has - cost);
    return `Cast ${a.name} for ${cost} ${name}.`;
  });
  b.setAttribute('aria-label', `Cast ${a.name}, costs ${cost}`);
  return b;
};
const CONDITIONS = ['Bleeding', 'Dazed', 'Frightened', 'Grabbed', 'Prone', 'Restrained', 'Slowed', 'Taunted', 'Weakened'];
const condition = (who, name) => {
  const play = sheets[who].play, on = () => play.conditions?.[name] || '', row = make('div', 'cond', make('b', '', name));
  const both = [['turn', 'End of turn'], ['save', 'Save ends']].map(([kind, text]) => {
    const b = make('button', '', text);
    b.type = 'button';
    b.setAttribute('aria-label', `${name}, ${text.toLowerCase()}`);
    b.onclick = () => { play.conditions = { ...play.conditions, [name]: on() === kind ? '' : kind }; show(); keepPlay(who); };
    return [kind, b];
  });
  const show = () => { row.classList.toggle('on', !!on()); both.forEach(([kind, b]) => b.setAttribute('aria-pressed', on() === kind)); };
  show();
  row.append(...both.map(([, b]) => b));
  return row;
};
