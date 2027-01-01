// Shows the imported sheet, split between the Sheet and Combat tabs, and edits what was read wrong.

/* how it is shown */

// # heading, - item, **bold**, [chosen], {A < 2} and a power roll's results
const inline = text => text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]|\{[^}]+\})/).filter(Boolean).map(t =>
  t.length > 4 && t.startsWith('**') && t.endsWith('**') ? make('b', '', t.slice(2, -2)) : /^\[.+\]$/.test(t) ? make('span', 'chip', t.slice(1, -1)) : /^\{.+\}$/.test(t) ? make('span', 'pot', t.slice(1, -1)) : t);
const marked = text => {
  const box = make('div', 'md');
  let list = null;
  for (const line of String(text || '').split('\n').map(t => t.trim()).filter(Boolean)) {
    const tier = line.match(/^(≤ ?11|12 ?[-–] ?16|17 ?\+) ?: ?(.*)$/);
    if (line.startsWith('- ')) { if (!list) box.append(list = make('ul')); list.append(make('li', '', ...inline(line.slice(2)))); continue; }
    list = null;
    if (line.startsWith('# ')) { const [name, kind] = line.slice(2).split(' · '); box.append(make('h4', '', ...inline(name), kind ? make('small', '', ' ' + kind) : null)); }
    else if (tier) box.append(make('div', 'tier', make('b', '', tier[1]), make('span', '', ...inline(tier[2]))));
    else box.append(make('p', '', ...inline(line)));
  }
  return box;
};
const cell = (name, value, cls = '') => make('div', 'cell ' + cls, make('b', '', value || '–'), make('span', '', name));
const gridOf = (size, ...cells) => { const g = make('div', 'grid', ...cells); g.style.setProperty('--cell', size); return g; };
const subhead = t => make('h3', 'sub', t);
const openKey = who => 'drawandhelp-sheet-' + who;     // what is open, remembered on this device
const openIn = who => { try { return JSON.parse(localStorage.getItem(openKey(who))) || {}; } catch { return {}; } };
let foldNo = 0;
const fold = (who, key, start, button, body) => {
  const open = openIn(who)[key] ?? start, show = on => { button.setAttribute('aria-expanded', on); body.hidden = !on; };
  body.id = 'fold' + ++foldNo;
  button.type = 'button';
  button.setAttribute('aria-controls', body.id);
  show(open);
  button.onclick = () => { const on = body.hidden; show(on); try { localStorage.setItem(openKey(who), JSON.stringify({ ...openIn(who), [key]: on })); } catch {} };
};
const part = (who, title, start, body, fix) => {
  if (!body.length) return null;
  const button = make('button', 'toggle', make('span', '', title)), inside = make('div', 'fbody', ...body, fix ? fixButton(title, fix) : null);
  fold(who, title, start, button, inside);
  return make('section', 'folder', make('header', '', make('h2', '', button)), inside);
};

/* the sections */
const NAMES = { might: 'Might', agility: 'Agility', reason: 'Reason', intuition: 'Intuition', presence: 'Presence', size: 'Size', speed: 'Speed', disengage: 'Disengage', stability: 'Stability',
  stamina: 'Stamina', winded: 'Winded at', dying: 'Dead at', recovery: 'Recovery value', recoveries: 'Recoveries', resource: 'Heroic resource', surge: 'Surge damage',
  name: 'Name', ancestry: 'Ancestry', class: 'Class', subclass: 'Subclass', career: 'Career', level: 'Level', wealth: 'Wealth', renown: 'Renown', xp: 'XP', weak: 'Weak', average: 'Average', strong: 'Strong' };
const fields = (of, ...keys) => keys.map(k => [NAMES[k] || k, () => of[k], v => { of[k] = v; }]);
const long = (of, key, label) => [label, () => of[key], v => { of[key] = v; }, true];
const abilityCard = (who, a, n) => {
  const facts = make('dl', 'facts');
  for (const [k, v] of [['Keywords', a.keywords], ['Distance', a.distance], ['Target', a.target]]) if (v) facts.append(make('dt', '', k), make('dd', '', v));
  const button = make('button', 'toggle', make('span', '', a.name), make('small', '', a.action || a.type), a.cost ? make('span', 'cost', a.cost) : null);
  if (a.cost) button.lastChild.setAttribute('aria-label', `costs ${a.cost}`);
  const body = make('div', 'in', a.flavor ? make('p', 'flavor', a.flavor) : null, facts.children.length ? facts : null, marked(a.text),
    make('div', 'pair', castButton(who, a), fixButton(a.name, () => [...[['Name', 'name'], ['Kind', 'type'], ['Cost', 'cost'], ['Action', 'action'], ['Keywords', 'keywords'], ['Distance', 'distance'], ['Target', 'target']].map(([l, k]) => [l, () => a[k], v => { a[k] = v; }]), long(a, 'flavor', 'Description'), long(a, 'text', 'Text')])));
  fold(who, `ability ${n} ${a.name}`, false, button, body);
  return make('div', 'ab', button, body);
};
const textParts = (title, c) => c.text ? [subhead(title), marked(c.text)] : [];
const sheetView = (who, it) => {
  const d = it.data, hero = d.hero ||= {}, st = d.stats ||= {}, pot = d.potency ||= {}, kit = d.kit ||= { mods: [], melee: [], ranged: [] }, n = v => parseInt(v, 10) || 0;
  const cards = d.cards, used = new Set(), take = test => { const got = cards.filter(c => !used.has(c) && test(c)); got.forEach(c => used.add(c)); return got; };
  const fixCard = c => () => [long(c, 'text', 'Text')], out = [], combat = [], add = (...a) => { const el = part(who, ...a); if (el) out.push(el); }, fight = (...a) => { const el = part(who, ...a); if (el) combat.push(el); };

  const line = [hero.level && `Level ${hero.level}`, hero.ancestry, hero.class].filter(Boolean).join(' ');
  out.push(make('div', 'hero', make('h2', '', hero.name || it.name), line ? make('p', '', line) : null, hero.subclass || hero.career ? make('p', 'soft', [hero.subclass, hero.career].filter(Boolean).join(' · ')) : null,
    make('div', 'tags', ...['wealth', 'renown', 'xp'].filter(k => hero[k]).map(k => make('span', '', `${NAMES[k]} ${hero[k]}`))),
    fixButton('hero', () => fields(hero, 'name', 'level', 'ancestry', 'class', 'subclass', 'career', 'wealth', 'renown', 'xp'))));

  add('Characteristics', true, [gridOf('3.4rem', ...['might', 'agility', 'reason', 'intuition', 'presence'].map(k => cell(NAMES[k], st[k], 'key'))), gridOf('4.1rem', ...['size', 'speed', 'disengage', 'stability'].map(k => cell(NAMES[k], st[k])))],
    () => fields(st, 'might', 'agility', 'reason', 'intuition', 'presence', 'size', 'speed', 'disengage', 'stability'));

  const bar = make('i'), meter = make('div', 'meter', bar), top = n(st.stamina), low = n(st.winded);
  meter.setAttribute('aria-hidden', 'true');
  const state = make('small'), res = st.resource || 'Heroic resource';
  const stamina = counter(who, 'Stamina', ' ', 'stamina', top, { min: -999, seen: v => {
    bar.style.width = Math.max(0, Math.min(100, top ? v / top * 100 : 0)) + '%';
    meter.classList.toggle('low', v <= low);
    state.textContent = `of ${top}` + (st.dying && v <= n(st.dying) ? ', dead' : v <= 0 ? ', dying' : v <= low ? ', winded' : '');
  } });
  stamina.querySelector('small').replaceWith(state);
  const recoveries = counter(who, 'Recoveries', `of ${st.recoveries || '–'}, each restores ${st.recovery || '–'}`, 'recoveries', n(st.recoveries));
  recoveries.lastChild.before(useRecovery(who, n(st.recovery), top));
  fight('Stamina and resources', true, [stamina, meter, hitRow(who, top),
    counter(who, 'Temporary Stamina', '', 'temporary', 0),
    recoveries,
    counter(who, res, '', 'resource', 0, { min: -99 }),
    counter(who, 'Surges', st.surge ? `${st.surge} damage each` : '', 'surges', 0),
    counter(who, 'Victories', '', 'victories', 0),
    gridOf('5.5rem', cell('Winded at', st.winded), cell('Dead at', st.dying))],
    () => fields(st, 'stamina', 'winded', 'dying', 'recovery', 'recoveries', 'resource', 'surge'));

  const groups = new Map();
  d.abilities.forEach((a, i) => { const k = a.type || 'Abilities'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(abilityCard(who, a, i)); });
  fight('Abilities', true, [...groups].flatMap(([k, list]) => [subhead(k.replace(/y$/, list.length > 1 ? 'ies' : 'y').replace(/(Strike|Maneuver|Action)$/, list.length > 1 ? '$1s' : '$1')), ...list]));


  const TIERS = ['≤11', '12–16', '17+'], bonus = (t, l) => l.some(Boolean) ? [subhead(t), gridOf('4.6rem', ...l.map((v, i) => cell(TIERS[i], v)))] : [];
  const worn = [['Kit', 'kit'], ['Weapon or implement', 'weapon'], ['Armor or ward', 'armor']];
  add('Equipment', false, [...(worn.some(([, k]) => kit[k]) ? [gridOf('7.5rem', ...worn.filter(([, k]) => kit[k]).map(([t, k]) => cell(t, kit[k], 'word')))] : []), ...(kit.mods.length ? [subhead('Modifiers'), gridOf('5.6rem', ...kit.mods.map(([k, v]) => cell(k, v)))] : []),
    ...bonus('Melee damage bonus', kit.melee), ...bonus('Ranged damage bonus', kit.ranged), ...(kit.effects ? [subhead('Effects'), marked(kit.effects)] : [])],
    () => [...worn.map(([t, k]) => [t, () => kit[k], v => { kit[k] = v; }]), ...kit.mods.map(m => [m[0], () => m[1], v => { m[1] = v; }]),
      ...['melee', 'ranged'].flatMap(k => kit[k].map((_, i) => [`${k === 'melee' ? 'Melee' : 'Ranged'} damage ${TIERS[i]}`, () => kit[k][i], v => { kit[k][i] = v; }])), long(kit, 'effects', 'Effects')]);

  for (const c of take(c => /^Gaining /.test(c.title))) fight(c.title, false, [marked(c.text)], fixCard(c));
  fight('Conditions', false, [...CONDITIONS.map(c => condition(who, c)), make('p', 'soft', `Save ends: ${d.saveEnds || 6} or higher on a d10 at the end of your turn.`)]);
  const weak = (d.immunities || []).length || (d.weaknesses || []).length;
  fight('Potency and defenses', false, [gridOf('4.6rem', ...['weak', 'average', 'strong'].map(k => cell(NAMES[k], pot[k]))),
    ...(weak ? [['Immunities', d.immunities], ['Weaknesses', d.weaknesses]].flatMap(([t, l]) => l?.length ? [subhead(t), make('div', 'tags', ...l.map(x => make('span', '', x)))] : []) : [])],
    () => [...fields(pot, 'weak', 'average', 'strong'), ...[['Immunities', 'immunities'], ['Weaknesses', 'weaknesses']].map(([t, k]) => [t, () => (d[k] || []).join(', '), v => { d[k] = v.split(',').map(x => x.trim()).filter(Boolean); }])]);
  for (const c of take(c => c.title === 'Roll Modifiers')) fight(c.title, false, [marked(c.text)], fixCard(c));
  for (const c of take(c => /^(Class Features|Ancestry Traits|Other Features)/.test(c.title))) add(c.title, false, [marked(c.text)], fixCard(c));

  const skills = d.skills || [];
  add('Skills', false, skills.flatMap(([name, list]) => [subhead(name), make('ul', 'skill', ...list.map(([t, on]) => { const li = make('li', on ? 'on' : '', t); if (on) li.append(make('span', 'sr', ' (trained)')); return li; }))]),
    () => skills.flatMap(([, list]) => list.map(x => [x[0], () => x[1], v => { x[1] = v ? 1 : 0; }, 'tick'])));

  const c = d.culture || {}, ways = [['Environment', c.environment], ['Organization', c.organization], ['Upbringing', c.upbringing]].filter(([, v]) => v && (v[0] || v[1]));
  add('Culture and languages', false, [c.name ? make('p', 'sub', c.name) : null, c.language ? marked(c.language) : null, ...ways.flatMap(([t, v]) => [subhead(`${t}: ${v[0]}`), marked(v[1])]), ...(c.languages ? [subhead('Languages'), marked(c.languages)] : []), c.note ? make('p', 'soft', c.note) : null].filter(Boolean),
    () => [['Culture', () => c.name, v => { c.name = v; }], long(c, 'language', 'Culture language'), ...ways.flatMap(([t, v]) => [[t, () => v[0], x => { v[0] = x; }], [`${t} gives`, () => v[1], x => { v[1] = x; }, true]]), long(c, 'languages', 'Languages'), long(c, 'note', 'Note')]);
  const k = d.career || {};
  add('Career', false, [k.name ? make('p', 'sub', k.name) : null, k.benefit ? marked(k.benefit) : null, k.title ? subhead(`Inciting incident: ${k.title}`) : null, k.rest ? marked(k.rest) : null].filter(Boolean),
    () => [['Career', () => k.name, v => { k.name = v; }], long(k, 'benefit', 'Benefit'), ['Inciting incident', () => k.title, v => { k.title = v; }], long(k, 'rest', 'Story')]);
  const x = d.complication || {};
  add('Complication', false, [x.name ? make('p', 'sub', x.name) : null, ...(x.benefit ? [subhead('Benefit'), marked(x.benefit)] : []), ...(x.rest ? [subhead('Drawback'), marked(x.rest)] : [])].filter(Boolean),
    () => [['Complication', () => x.name, v => { x.name = v; }], long(x, 'benefit', 'Benefit'), long(x, 'rest', 'Drawback')]);

  const turn = take(c => /^(Your Turn|Spending Hero Tokens)$/.test(c.title)), rules = take(c => c.rules);
  for (const c of take(() => true)) add(c.title, false, [marked(c.text)], fixCard(c));
  fight('Your turn and rules', false, [...turn, ...rules].flatMap(c => textParts(c.title, c)));
  return { sheet: out, combat };
};

/* correcting what was read wrong */
let fixing = null;
const fixButton = (title, list) => {
  const b = make('button', 'fix', 'Edit');
  b.type = 'button';
  b.setAttribute('aria-label', `Edit ${title}`);
  b.onclick = () => openFix(title, list());
  return b;
};
const openFix = (title, list) => {
  const who = player;
  $('sdtitle').textContent = `Edit ${title}`;
  const inputs = list.map(([label, get, , kind], i) => {
    const el = document.createElement(kind === true ? 'textarea' : 'input'), lab = make('label', kind === 'tick' ? 'tick' : '');
    el.id = 'sf' + i;
    if (kind === 'tick') { el.type = 'checkbox'; el.checked = !!get(); lab.append(el, label); return [el, lab]; }
    lab.textContent = label;
    lab.htmlFor = el.id;
    el.value = get() || '';
    return [el, make('div', 'field', lab, el)];
  });
  $('sfields').replaceChildren(...(list.some(f => f[3] === true) ? [make('p', '', 'In longer text, # starts a heading, - a list item, and **two stars** make it bold.')] : []), ...inputs.map(([, row]) => row));
  fixing = async () => {
    list.forEach(([, , set, kind], i) => set(kind === 'tick' ? inputs[i][0].checked : inputs[i][0].value.trim()));
    $('sdlg').close();
    const it = sheets[who];
    it.data = { ...it.data };                       // a new object, so it is drawn again
    drawSheet();
    const save = () => keepData(who, it.stamp, it.data).catch(() => toast("Couldn't save the change.", 'Try again', save, true));
    save();
  };
  $('sdlg').showModal();
  $('sdlg').scrollTop = 0;
  $('sdtitle').focus({ preventScroll: true });
};
$('scancel').onclick = () => $('sdlg').close();
$('sform').addEventListener('submit', e => { e.preventDefault(); fixing(); });
