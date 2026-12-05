'use strict';
/* Бюджет — личный трекер расходов. Vanilla JS, без сборки, офлайн. Данные: localStorage. */
(() => {
const KEY = 'budget-tracker-v1';
const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const MSHORT = ['янв','фев','мар','апр','май','июн','июл','авг','сен','окт','ноя','дек'];
const COLORS = ['#22c55e','#10b981','#14b8a6','#06b6d4','#3b82f6','#6366f1','#a855f7','#ec4899','#ef4444','#f97316','#f59e0b','#eab308','#84cc16','#94a3b8'];
const EMOJIS = ['🛍️','👦','👧','✂️','🏷️','🛒','🥦','☕','🌯','🍕','🍔','🧻','🔌','👕','👟','🏋️','💊','🎁','👩','🧒','👵','👨‍👩‍👧','🏢','📎','🧰','🥐','📅','📱','🌐','⚖️','🌍','🤖','🏍️','🚗','⛽','🛠️','🏠','🏦','💳','👜','📦','💼','💰','💸','🎮','🎬','📚','✈️','🐱','🐶','🧾','💡','🎓','🧴','🩺','🍺','❤️','⭐'];
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pdate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const nf0 = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf = { format: n => { n = round2(n); return Number.isInteger(n) ? nf0.format(n) : nf2.format(n); } };
const money = n => nf.format(n) + '\u00a0₽';
const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'м' : n >= 1000 ? Math.round(n / 1000) + 'к' : String(Math.round(n));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const validColor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#94a3b8';
const tint = c => validColor(c) + '2e';

/* ---------- seed ---------- */
function mix(hex, f) {
  const n = parseInt(validColor(hex).slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = f > 0 ? 255 : 0, p = Math.abs(f);
  [r, g, b] = [r, g, b].map(x => Math.round(x + (t - x) * p));
  return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}
const SEED_EXP = [
  { id: 'market', name: 'Маркетплейс', icon: '🛍️', color: '#a855f7', subs: [['Повседневное','🧻','еда, ножи, салфетки'],['Электроника','🔌'],['Одежда','👕'],['Спорт','🏋️']] },
  { id: 'shops', name: 'Магазины', icon: '🛒', color: '#22c55e', subs: [['Продукты','🥦'],['Кофе','☕'],['Шаурма/фастфуд','🌯']] },
  { id: 'wife', name: 'Жена', hint: 'переводы', icon: '👩', color: '#ec4899', subs: [['Аптека','💊'],['Продукты','🥦'],['Подарки','🎁'],['Переводы/прочее','💸']] },
  { id: 'kids', name: 'Дети', icon: '🧒', color: '#f59e0b', subs: [['Артём','👦','Рязань'],['Саша и Маша','👧','Москва']] },
  { id: 'family', name: 'Семья', hint: 'мама, бабушка', icon: '👵', color: '#14b8a6', subs: [['Аптека','💊'],['Продукты','🥦'],['Подарки','🎁'],['Прочее','📦']] },
  { id: 'office', name: 'Офис', hint: 'командировка', icon: '🏢', color: '#3b82f6', subs: [['Канцелярка','📎'],['Бытовые приборы','🧰'],['Еда/кофейня','🥐']] },
  { id: 'bills', name: 'Обязательные платежи', icon: '📅', color: '#ef4444', subs: [['МТС','📱'],['Интернет','🌐'],['Алименты','⚖️','', 'vtb']] },
  { id: 'world', name: 'Плати по миру / Цифровые', icon: '🌍', color: '#06b6d4', subs: [['FK Мото','🏍️'],['Grok','🤖']] },
  { id: 'debts', name: 'Долги и кредиты', icon: '🏦', color: '#f97316', subs: [['Ozon','📦','', '', 'd_ozon', 'debts_ozon'],['Сплит','💳','', '', 'd_split', 'debts_split']] },
  { id: 'other', name: 'Прочее', icon: '📦', color: '#94a3b8', subs: [] },
];
function seedData() {
  const cats = [];
  SEED_EXP.forEach(c => {
    cats.push({ id: c.id, name: c.name, hint: c.hint || '', icon: c.icon, color: c.color, parent: null, type: 'expense', acc: '' });
    c.subs.forEach((s, i) => cats.push({ id: s[5] || `${c.id}_s${i}`, name: s[0], hint: s[2] || '', icon: s[1], color: mix(c.color, (i - (c.subs.length - 1) / 2) * 0.14), parent: c.id, type: 'expense', acc: s[3] || '', debtId: s[4] || undefined }));
  });
  cats.push({ id: 'inc_salary', name: 'Зарплата ВТБ', hint: '', icon: '💼', color: '#22c55e', parent: null, type: 'income', acc: 'vtb' });
  cats.push({ id: 'inc_other', name: 'Прочий доход', hint: '', icon: '💰', color: '#eab308', parent: null, type: 'income', acc: '' });
  const rule = (kw, cat, sub) => ({ id: uid() + kw.length + Math.random().toString(36).slice(2, 4), kw, cat, sub: sub || '' });
  return {
    version: 2,
    cats,
    accounts: [
      { id: 'main', name: 'Общий', icon: '👛', initial: 0, note: '' },
      { id: 'vtb', name: 'ВТБ', icon: '🏦', initial: 0, note: 'зарплатная карта' },
      { id: 'yandex', name: 'Яндекс', icon: '🟡', initial: 0, note: 'накопительный, % каждый день' },
      { id: 'cash', name: 'Наличные', icon: '💵', initial: 0, note: '' },
    ],
    debts: [
      { id: 'd_ozon', name: 'Ozon', icon: '📦', initial: 0, sub: 'debts_ozon' },
      { id: 'd_split', name: 'Сплит', icon: '💳', initial: 0, sub: 'debts_split' },
    ],
    tags: seedTags(),
    tx: [],
    rules: [
      rule('ozon', 'market'), rule('wildberries', 'market'), rule('вайлдберриз', 'market'), rule('яндекс маркет', 'market'),
      rule('пятерочка', 'shops', 'shops_s0'), rule('пятёрочка', 'shops', 'shops_s0'), rule('магнит', 'shops', 'shops_s0'), rule('перекресток', 'shops', 'shops_s0'), rule('вкусвилл', 'shops', 'shops_s0'), rule('ашан', 'shops', 'shops_s0'),
      rule('coffee', 'shops', 'shops_s1'), rule('кофе', 'shops', 'shops_s1'), rule('шаурма', 'shops', 'shops_s2'), rule('kfc', 'shops', 'shops_s2'), rule('burger', 'shops', 'shops_s2'), rule('макдоналдс', 'shops', 'shops_s2'),
      rule('мтс', 'bills', 'bills_s0'), rule('mts', 'bills', 'bills_s0'), rule('алимент', 'bills', 'bills_s2'),
      rule('grok', 'world', 'world_s1'), rule('fk moto', 'world', 'world_s0'), rule('зарплата', 'inc_salary'),
    ],
    budgets: {},
    settings: { showAccounts: false, amountInput: 'phone' },
  };
}

/* ---------- storage ---------- */
let S;
function seedTags() {
  return [
    { id: 'tag_wife', name: 'Жена', hint: '', icon: '👩', color: '#ec4899' },
    { id: 'tag_artem', name: 'Артём', hint: 'Рязань', icon: '👦', color: '#f59e0b' },
    { id: 'tag_sasha', name: 'Саша и Маша', hint: 'Москва', icon: '👧', color: '#eab308' },
    { id: 'tag_family', name: 'Семья', hint: '', icon: '👵', color: '#14b8a6' },
    { id: 'tag_kawa', name: 'Kawasaki', hint: '', icon: '🏍️', color: '#ef4444' },
    { id: 'tag_garage', name: 'Гараж', hint: '', icon: '🛠️', color: '#f97316' },
    { id: 'tag_home', name: 'Дом', hint: '', icon: '🏠', color: '#3b82f6' },
  ];
}
function migrate(d) {
  const base = seedData();
  if (!d || !Array.isArray(d.tx) || !Array.isArray(d.cats)) return base;
  d.accounts = Array.isArray(d.accounts) && d.accounts.length ? d.accounts : base.accounts;
  if (!d.accounts.find(a => a.id === 'main')) d.accounts.unshift(base.accounts[0]);
  d.debts = d.debts || []; d.rules = d.rules || []; d.budgets = d.budgets || {};
  d.settings = Object.assign({ showAccounts: false, amountInput: 'phone' }, d.settings || {});
  d.tags = Array.isArray(d.tags) ? d.tags : [];
  d.tx.forEach(x => {
    if (!Array.isArray(x.tags)) x.tags = x.tag ? [x.tag] : [];
    delete x.tag;
  });
  const from = Number(d.version) || 1;
  if (from < 2) {
    seedTags().forEach(t => { if (!d.tags.find(x => x.id === t.id)) d.tags.push(Object.assign({}, t)); });
    migrateKids(d);
    migrateDebts(d);
  }
  d.version = Math.max(from, 2);
  return d;
}
function migrateKids(d) {
  if (!d.cats.some(c => c.id === 'kids')) return;
  const oldNames = ['Аптека', 'Продукты', 'Подарки', 'Прочее'];
  const kidsSubs = d.cats.filter(c => c.parent === 'kids');
  const hasNew = kidsSubs.some(s => s.name === 'Артём' || s.name === 'Саша и Маша');
  const isOldSeed = kidsSubs.length > 0 && kidsSubs.every(s => /^kids_s[0-3]$/.test(s.id)) && kidsSubs.some(s => oldNames.includes(s.name)) && !hasNew;
  const addSub = (id, name, hint, icon, f) => {
    if (d.cats.some(c => c.parent === 'kids' && (c.id === id || c.name === name))) return;
    const parent = d.cats.find(c => c.id === 'kids');
    const color = parent ? mix(parent.color, f) : '#f59e0b';
    d.cats.push({ id: d.cats.some(c => c.id === id) ? 'c_' + uid() : id, name, hint, icon, color, parent: 'kids', type: 'expense', acc: '' });
  };
  if (isOldSeed) {
    const oldIds = kidsSubs.map(s => s.id);
    d.tx.forEach(x => { if (oldIds.includes(x.sub)) x.sub = null; });
    (d.rules || []).forEach(r => { if (oldIds.includes(r.sub)) r.sub = ''; });
    d.cats = d.cats.filter(c => !oldIds.includes(c.id));
    addSub('kids_s0', 'Артём', 'Рязань', '👦', -0.1);
    addSub('kids_s1', 'Саша и Маша', 'Москва', '👧', 0.1);
  } else {
    addSub('kids_s0', 'Артём', 'Рязань', '👦', -0.1);
    addSub('kids_s1', 'Саша и Маша', 'Москва', '👧', 0.1);
  }
}
function migrateDebts(d) {
  const OLD = [
    { id: 'd_garage', sub: 'debts_s0' },
    { id: 'd_kawa', sub: 'debts_s1' },
    { id: 'd_gifts', sub: 'debts_s2' },
  ];
  OLD.forEach(o => {
    const debt = d.debts.find(x => x.id === o.id);
    const used = d.tx.some(x => x.debtId === o.id || x.sub === o.sub) || (debt && Number(debt.initial) > 0);
    if (used) return;
    d.debts = d.debts.filter(x => x.id !== o.id);
    d.cats = d.cats.filter(c => c.id !== o.sub);
    d.rules = (d.rules || []).filter(r => r.sub !== o.sub && r.cat !== o.sub);
  });
  const parent = d.cats.find(c => c.id === 'debts') || { color: '#f97316' };
  const addDebt = (id, sub, name, icon, f) => {
    let c = d.cats.find(x => x.id === sub) || d.cats.find(x => x.parent === 'debts' && x.name === name);
    if (!c) {
      c = { id: sub, name, hint: '', icon, color: mix(parent.color, f), parent: 'debts', type: 'expense', acc: '', debtId: id };
      d.cats.push(c);
    } else if (!c.debtId) c.debtId = id;
    let debt = d.debts.find(x => x.id === id) || d.debts.find(x => x.name === name);
    if (!debt) d.debts.push({ id, name, icon, initial: 0, sub: c.id });
    else { if (!debt.sub) debt.sub = c.id; if (debt.id !== id && !d.tx.some(x => x.debtId === debt.id)) debt.id = id; }
  };
  addDebt('d_ozon', 'debts_ozon', 'Ozon', '📦', -0.1);
  addDebt('d_split', 'debts_split', 'Сплит', '💳', 0.1);
}
function load() {
  try { const r = localStorage.getItem(KEY); if (r) return migrate(JSON.parse(r)); } catch (e) { console.warn('load failed', e); }
  const s = seedData();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Не удалось сохранить: ' + e.message); }
}

/* ---------- model helpers ---------- */
const cat = id => S.cats.find(c => c.id === id);
const subsOf = id => S.cats.filter(c => c.parent === id);
const tops = type => S.cats.filter(c => !c.parent && c.type === type);
const account = id => S.accounts.find(a => a.id === id) || S.accounts[0];
const nodeOf = x => cat(x.sub) || cat(x.cat);
const debtPaid = id => round2(S.tx.filter(x => x.debtId === id).reduce((s, x) => s + x.amount, 0));
const cmpTx = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0);
const catLabel = (c) => c ? c.name + (c.hint ? ` (${c.hint})` : '') : '—';
const tagById = id => (S.tags || []).find(t => t.id === id);
const tagsOf = x => (Array.isArray(x && x.tags) ? x.tags : []).filter(id => tagById(id));
const tagLabel = t => t ? t.name + (t.hint ? ` (${t.hint})` : '') : '';
function autoTagFor(catId, subId) {
  const byId = { wife: 'tag_wife', family: 'tag_family', kids_s0: 'tag_artem', kids_s1: 'tag_sasha' };
  let id = (subId && byId[subId]) || (byId[catId] && catId !== 'kids' ? byId[catId] : null);
  if (!id) {
    const node = (subId && cat(subId)) || cat(catId);
    const byName = { 'Жена': 'tag_wife', 'Семья': 'tag_family', 'Артём': 'tag_artem', 'Саша и Маша': 'tag_sasha' };
    if (node) id = byName[node.name] || null;
  }
  return id && tagById(id) ? id : null;
}
function applyAutoTag(catId, subId) {
  const id = autoTagFor(catId, subId);
  if (id && !(qa.tags && qa.tags.length)) qa.tags = [id];
}
function tagSum(id, from, to, type = 'expense') {
  return round2(S.tx.filter(x => x.type === type && tagsOf(x).includes(id) && (!from || (x.date >= from && x.date <= to))).reduce((s, x) => s + x.amount, 0));
}

const ui = { screen: 'home', period: 'month', anchor: iso(new Date()), from: '', to: '', cat: '', sub: '', tag: '', tagView: '', limit: 60, repOpen: {} };

function rangeInfo() {
  const a = pdate(ui.anchor), y = a.getFullYear(), m = a.getMonth();
  switch (ui.period) {
    case 'week': {
      const dow = (a.getDay() + 6) % 7, s = new Date(y, m, a.getDate() - dow), e = new Date(y, m, a.getDate() - dow + 6);
      const label = s.getMonth() === e.getMonth() ? `${s.getDate()}–${e.getDate()} ${MSHORT[e.getMonth()]}` : `${s.getDate()} ${MSHORT[s.getMonth()]} – ${e.getDate()} ${MSHORT[e.getMonth()]}`;
      return { from: iso(s), to: iso(e), label };
    }
    case 'year': return { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
    case 'all': return { from: '0000-01-01', to: '9999-12-31', label: 'Всё время' };
    case 'custom': {
      const f = ui.from || iso(new Date(y, m, 1)), t = ui.to || iso(new Date(y, m + 1, 0));
      const fm = s => s.split('-').reverse().join('.');
      return { from: f, to: t, label: `${fm(f).slice(0, 5)} – ${fm(t).slice(0, 5)}` };
    }
    default: return { from: iso(new Date(y, m, 1)), to: iso(new Date(y, m + 1, 0)), label: `${MONTHS[m]} ${y}` };
  }
}
function shiftAnchor(dir, unit) {
  const a = pdate(ui.anchor);
  const n = unit === 'week' ? new Date(a.getFullYear(), a.getMonth(), a.getDate() + 7 * dir) : unit === 'year' ? new Date(a.getFullYear() + dir, a.getMonth(), 1) : new Date(a.getFullYear(), a.getMonth() + dir, 1);
  ui.anchor = iso(n);
}
function agg(from, to) {
  const r = { inc: 0, exp: 0, cat: new Map(), sub: new Map() };
  S.tx.forEach(x => {
    if (x.date < from || x.date > to) return;
    if (x.type === 'income') r.inc += x.amount;
    else if (x.type === 'expense') {
      r.exp += x.amount;
      r.cat.set(x.cat, (r.cat.get(x.cat) || 0) + x.amount);
      if (x.sub) r.sub.set(x.sub, (r.sub.get(x.sub) || 0) + x.amount);
    }
  });
  return r;
}
function matchF(x) {
  if (ui.tag && !tagsOf(x).includes(ui.tag)) return false;
  if (!ui.cat) return true;
  if (x.type === 'transfer' || x.cat !== ui.cat) return false;
  return !ui.sub || x.sub === ui.sub;
}
function accBalance(id) {
  const a = account(id);
  let b = Number(a.initial) || 0;
  S.tx.forEach(x => {
    if (x.type === 'income' && x.acc === id) b += x.amount;
    else if (x.type === 'expense' && x.acc === id) b -= x.amount;
    else if (x.type === 'transfer') { if (x.acc === id) b -= x.amount; if (x.to === id) b += x.amount; }
  });
  return round2(b);
}

/* ---------- toast / sheets ---------- */
let toastT;
function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button id="toast-act">${esc(action.label)}</button>` : '');
  t.classList.add('show');
  if (action) $('#toast-act').onclick = () => { action.fn(); t.classList.remove('show'); };
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), action ? 5500 : 2400);
}
const sheetStack = [];
function openSheet(fn) { sheetStack.push(fn); paintSheet(); document.body.classList.add('noscroll'); }
function popSheet() { sheetStack.pop(); sheetStack.length ? paintSheet() : closeSheet(); }
function closeSheet() { sheetStack.length = 0; const s = $('#sheet'); s.classList.remove('open'); s.innerHTML = ''; document.body.classList.remove('noscroll'); render(); }
function paintSheet() {
  const s = $('#sheet'), old = $('.sheet-body', s), st = old ? old.scrollTop : 0;
  const r = sheetStack[sheetStack.length - 1]();
  s.innerHTML = `<div class="sheet-back" data-act="sheet-close"></div><div class="sheet-panel"><div class="sheet-head">
    ${sheetStack.length > 1 ? '<button data-act="sheet-pop" aria-label="Назад">‹</button>' : '<span style="width:46px"></span>'}
    <h2>${esc(r.title)}</h2><button data-act="sheet-close" aria-label="Закрыть">✕</button></div><div class="sheet-body">${r.html}</div></div>`;
  s.classList.add('open');
  const b = $('.sheet-body', s); b.scrollTop = st;
  if (r.mount) r.mount(b);
}
const refreshSheet = () => paintSheet();

/* ---------- screens ---------- */
function render() {
  const y = window.scrollY;
  const fns = { home: renderHome, reports: renderReports, tags: renderTags, debts: renderDebts, more: renderMore };
  $('#main').innerHTML = fns[ui.screen]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.s === ui.screen));
  window.scrollTo(0, y);
}
const hero = (title, sub = '', arrows = '') => `<section class="hero"><div class="hero-bar">${arrows ? arrows.l : '<span style="width:46px"></span>'}<div class="hero-title">${title}</div>${arrows ? arrows.r : '<span style="width:46px"></span>'}</div>${sub}</section>`;
const dot = (n, size = '') => `<span class="dot" style="background:${tint(n.color)}">${esc(n.icon)}</span>`;

function groupData(list, type) {
  const m = new Map();
  list.forEach(x => {
    if (x.type !== type) return;
    const key = ui.cat ? (x.sub || '_none') : x.cat;
    m.set(key, (m.get(key) || 0) + x.amount);
  });
  return [...m].map(([id, v]) => ({
    id, v: round2(v),
    node: id === '_none' ? { name: 'Без подкатегории', icon: '•', color: '#64748b' } : cat(id) || { name: 'Без категории', icon: '❔', color: '#64748b' },
  })).sort((a, b) => b.v - a.v);
}

function donutSvg(data, total) {
  const R = 78, C = 2 * Math.PI * R;
  if (!total) return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" fill="none" stroke="#25302a" stroke-width="26"/></svg>`;
  let off = 0;
  const arcs = data.map(d => {
    const len = d.v / total * C, gap = data.length > 1 ? Math.min(2.5, len * 0.3) : 0;
    const dim = ui.sub && ui.sub !== d.id ? ' dim' : '';
    const s = `<circle class="slice${dim}" data-act="slice" data-id="${esc(d.id)}" cx="100" cy="100" r="${R}" fill="none" stroke="${validColor(d.node.color)}" stroke-width="26" stroke-dasharray="${Math.max(len - gap, 0.1)} ${C - len + gap}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"/>`;
    off += len; return s;
  }).join('');
  return `<svg viewBox="0 0 200 200">${arcs}</svg>`;
}

function renderHome() {
  if (ui.cat && !cat(ui.cat)) { ui.cat = ''; ui.sub = ''; }
  const ri = rangeInfo();
  const inRange = S.tx.filter(x => x.date >= ri.from && x.date <= ri.to);
  let inc = 0, exp = 0;
  inRange.forEach(x => { if (x.type === 'income') inc += x.amount; else if (x.type === 'expense') exp += x.amount; });
  const list = inRange.filter(matchF).sort(cmpTx);
  const dtype = ui.cat ? cat(ui.cat).type : 'expense';
  const data = groupData(list, dtype), total = round2(data.reduce((s, d) => s + d.v, 0));
  const nav = ['month', 'week', 'year'].includes(ui.period);
  const arrows = { l: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="-1" aria-label="Назад">‹</button>`, r: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="1" aria-label="Вперёд">›</button>` };
  const bal = round2(inc - exp);
  const sum = `<div class="hero-sum"><div class="hs-main"><small>Баланс периода</small><b>${bal < 0 ? '−' : ''}${money(Math.abs(bal))}</b></div>
    <div class="hs-row"><div><small>Доходы</small><b class="pos">${inc ? '+' : ''}${money(inc)}</b></div><div><small>Расходы</small><b class="neg">${exp ? '−' : ''}${money(exp)}</b></div></div></div>`;

  const optCat = `<option value="">Все категории</option><optgroup label="Расходы">${tops('expense').map(c => `<option value="${c.id}" ${ui.cat === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</optgroup><optgroup label="Доходы">${tops('income').map(c => `<option value="${c.id}" ${ui.cat === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</optgroup>`;
  const optSub = ui.cat ? `<option value="">Все подкатегории</option>${subsOf(ui.cat).map(c => `<option value="${c.id}" ${ui.sub === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}` : '';
  const periods = [['month', 'Месяц'], ['week', 'Неделя'], ['year', 'Год'], ['all', 'Всё время'], ['custom', 'Свой период']];
  const filters = `<div class="filters">
    <select data-change="period" aria-label="Период">${periods.map(p => `<option value="${p[0]}" ${ui.period === p[0] ? 'selected' : ''}>${p[1]}</option>`).join('')}</select>
    <select data-change="fcat" class="${ui.cat ? 'on' : ''}" aria-label="Категория">${optCat}</select>
    ${ui.cat && subsOf(ui.cat).length ? `<select data-change="fsub" class="${ui.sub ? 'on' : ''}" aria-label="Подкатегория">${optSub}</select>` : ''}
    ${(S.tags || []).length ? `<select data-change="ftag" class="${ui.tag ? 'on' : ''}" aria-label="Цель"><option value="">Все цели</option>${S.tags.map(t => `<option value="${t.id}" ${ui.tag === t.id ? 'selected' : ''}>${esc(t.icon + ' ' + tagLabel(t))}</option>`).join('')}</select>` : ''}
    ${ui.period === 'custom' ? `<input type="date" data-change="from" value="${ri.from}" aria-label="С"><input type="date" data-change="to" value="${ri.to}" aria-label="По">` : ''}
  </div>`;

  // donut card
  const dn = ui.cat ? cat(ui.cat) : null;
  const centerLbl = ui.sub ? (cat(ui.sub) || {}).name : ui.cat ? dn.name : (dtype === 'income' ? 'Доходы' : 'Расходы');
  const center = `<div class="donut-c">${ui.cat ? `<span class="ic">${esc((cat(ui.sub) || dn).icon)}</span>` : ''}<small>${esc(centerLbl || '')}</small><b>${total ? money(total) : '0\u00a0₽'}</b></div>`;
  const budgetOn = ui.period === 'month' && !ui.cat;
  const ag = budgetOn ? agg(ri.from, ri.to) : null;
  const legend = data.map(d => {
    const pct = total ? Math.round(d.v / total * 1000) / 10 : 0;
    const lim = budgetOn ? Number(S.budgets[d.id]) || 0 : 0;
    const bar = lim ? `<div class="bar"><i class="${d.v > lim ? 'over' : d.v > lim * .8 ? 'warn' : ''}" style="width:${Math.min(100, d.v / lim * 100)}%"></i></div>` : '';
    return `<button class="lg" data-act="slice" data-id="${esc(d.id)}">${dot(d.node)}<span class="nm"><b>${esc(d.node.name)}</b><small>${String(pct).replace('.', ',')}%${d.node.hint ? ' · ' + esc(d.node.hint) : ''}${lim ? ` · лимит ${money(lim)}` : ''}</small>${bar}</span><span class="am">${money(d.v)}</span></button>`;
  }).join('');
  const donutCard = `<section class="card">
    ${ui.cat ? `<button class="crumb" data-act="drill-up">‹ ${esc(dn.icon)} ${esc(dn.name)}${ui.sub && cat(ui.sub) ? ' › ' + esc(cat(ui.sub).name) : ''}</button>` : ''}
    <div class="donut-wrap">${donutSvg(data, total)}${center}</div>
    ${total ? `<div class="legend">${legend}</div>` : `<div class="empty">${S.tx.length ? 'Нет операций за этот период' : 'Нажми зелёный «+», чтобы добавить первую трату'}</div>`}
  </section>`;

  const accs = S.settings.showAccounts ? `<div class="accs">${S.accounts.map(a => { const b = accBalance(a.id); return `<div><small>${esc(a.icon)} ${esc(a.name)}</small><b class="${b < 0 ? 'neg' : ''}">${money(b)}</b></div>`; }).join('')}</div>` : '';

  // tx list
  const shown = list.slice(0, ui.limit);
  let html = '', curDay = '';
  const todayS = iso(new Date()), yest = iso(new Date(Date.now() - 864e5));
  const dayTotals = {};
  list.forEach(x => { if (x.type !== 'transfer') dayTotals[x.date] = (dayTotals[x.date] || 0) + (x.type === 'income' ? x.amount : -x.amount); });
  shown.forEach((x, i) => {
    if (x.date !== curDay) {
      if (i) html += '</div>';
      curDay = x.date;
      const d = pdate(x.date);
      const nm = x.date === todayS ? 'Сегодня' : x.date === yest ? 'Вчера' : d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
      const dt = dayTotals[x.date] || 0;
      html += `<div class="day"><span>${esc(nm)}</span><span>${dt ? (dt > 0 ? '+' : '−') + money(Math.abs(dt)) : ''}</span></div><div class="txs">`;
    }
    html += txRow(x);
  });
  if (shown.length) html += '</div>';
  const more = list.length > shown.length ? `<div class="pad"><button class="btn block" data-act="more-tx">Показать ещё (${list.length - shown.length})</button></div>` : '';
  const listHead = `<div class="pad" style="padding-bottom:0"><h3 style="margin:8px 4px 0;font-size:17px">Операции <small>${list.length}</small></h3></div>`;
  return hero(esc(ri.label), sum, arrows) + accs + filters + goalsStrip(ri) + donutCard + listHead + (html || '<div class="empty">Пока пусто</div>') + more;
}


function goalsStrip(ri) {
  const rows = (S.tags || []).map(t => ({ t, v: tagSum(t.id, ri.from, ri.to) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
  if (!rows.length) return '';
  return `<section class="card goals-card">
    <div class="row"><h3 class="sp" style="margin:0">Цели</h3><small>${esc(ri.label)}</small><button class="btn sm" data-act="nav" data-s="tags">Все ›</button></div>
    <div class="goals-strip">${rows.map(r => `<button class="gpill ${ui.tag === r.t.id ? 'on' : ''}" data-act="goto-tag" data-id="${r.t.id}" style="border-color:${validColor(r.t.color)}"><span>${esc(r.t.icon)}</span><span class="gn">${esc(r.t.name)}</span><b>${money(r.v)}</b></button>`).join('')}</div>
  </section>`;
}
function txRow(x) {
  if (x.type === 'transfer') {
    return `<button class="tx" data-act="edit" data-id="${x.id}"><span class="dot" style="background:#6aa9ff2e">🔁</span><span class="nm"><b>Перевод</b><small>${esc(account(x.acc).name)} → ${esc(account(x.to).name)}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span class="am" style="color:var(--blue)">${money(x.amount)}</span></button>`;
  }
  const n = nodeOf(x) || { name: 'Без категории', icon: '❔', color: '#64748b' };
  const parent = x.sub && cat(x.cat) ? cat(x.cat).name : '';
  const sub = [parent, x.note, S.settings.showAccounts ? account(x.acc).name : ''].filter(Boolean).join(' · ');
  const chips = tagsOf(x).map(id => { const t = tagById(id); return `<span class="gchip" style="background:${tint(t.color)};color:${validColor(t.color)}">${esc(t.icon)} ${esc(t.name)}</span>`; }).join('');
  const inc = x.type === 'income';
  return `<button class="tx" data-act="edit" data-id="${x.id}">${dot(n)}<span class="nm"><b>${esc(n.name)}</b>${chips}<small>${esc(sub)}</small></span><span class="am ${inc ? 'pos' : ''}">${inc ? '+' : '−'}${money(x.amount)}</span></button>`;
}

/* ---- reports ---- */
function renderReports() {
  const a = pdate(ui.anchor), y = a.getFullYear(), m = a.getMonth();
  const mf = (yy, mm) => { const d = new Date(yy, mm, 1); return agg(iso(d), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))); };
  const cur = mf(y, m), prev = mf(y, m - 1);
  const arrows = { l: `<button class="ib" data-act="rshift" data-d="-1">‹</button>`, r: `<button class="ib" data-act="rshift" data-d="1">›</button>` };
  const dl = (c, p) => { const d = round2(c - p); if (!p && !c) return '<span class="dl muted">—</span>'; if (!p) return '<span class="dl neg">новое</span>'; const pc = Math.round(d / p * 100); return `<span class="dl ${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${d > 0 ? '+' : ''}${pc}%</span>`; };
  const dd = round2(cur.exp - prev.exp);
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Расходы за месяц</small><b>${money(cur.exp)}</b></div>
    <div class="hs-row"><div><small>Прошлый месяц</small><b>${money(prev.exp)}</b></div><div><small>Разница</small><b class="${dd > 0 ? 'neg' : 'pos'}">${dd > 0 ? '+' : dd < 0 ? '−' : ''}${money(Math.abs(dd))}</b></div></div></div>`;

  // 6-month chart
  const months = []; for (let i = 5; i >= 0; i--) { const d = new Date(y, m - i, 1); months.push({ y: d.getFullYear(), m: d.getMonth(), ...mf(d.getFullYear(), d.getMonth()) }); }
  const mx = Math.max(1, ...months.map(x => Math.max(x.inc, x.exp)));
  const W = 320, H = 150, bw = 16, gw = W / 6;
  const bars = months.map((x, i) => {
    const cx = gw * i + gw / 2, hi = x.inc / mx * 88, he = x.exp / mx * 88, sel = i === 5;
    return `<g data-act="rgo" data-y="${x.y}" data-m="${x.m}" style="cursor:pointer"><rect x="${gw * i + 2}" y="0" width="${gw - 4}" height="${H}" fill="${sel ? '#ffffff0d' : 'transparent'}" rx="8"/>
      <rect x="${cx - bw - 1}" y="${112 - hi}" width="${bw}" height="${Math.max(hi, 1)}" rx="4" fill="#22b35e"/><rect x="${cx + 1}" y="${112 - he}" width="${bw}" height="${Math.max(he, 1)}" rx="4" fill="#ff7a74"/>
      <text x="${cx}" y="${108 - Math.max(he, hi) - 4}" text-anchor="middle" style="fill:#ecf3ee">${x.exp ? kfmt(x.exp) : ''}</text>
      <text x="${cx}" y="130" text-anchor="middle" style="${sel ? 'fill:#ecf3ee;font-weight:700' : ''}">${MSHORT[x.m]}</text></g>`;
  }).join('');
  const chart = `<section class="card chart"><h3>Динамика за 6 месяцев</h3><svg viewBox="0 0 ${W} 140">${bars}</svg><div class="legend-i"><span><i style="background:#22b35e"></i>Доходы</span><span><i style="background:#ff7a74"></i>Расходы</span><span>(подпись — расходы)</span></div></section>`;

  // compare table
  const ids = new Set([...cur.cat.keys(), ...prev.cat.keys()]);
  const rows = [...ids].map(id => ({ id, c: cur.cat.get(id) || 0, p: prev.cat.get(id) || 0, node: cat(id) || { name: 'Без категории', icon: '❔', color: '#64748b' } })).sort((a, b) => b.c - a.c || b.p - a.p);
  const table = rows.map(r => {
    const open = ui.repOpen[r.id], share = cur.exp ? r.c / cur.exp * 100 : 0;
    let h = `<button class="cmp" data-act="rtoggle" data-id="${esc(r.id)}">${dot(r.node)}<span class="sp"><b>${esc(r.node.name)}</b> <small>${Math.round(share)}%</small><div class="bar"><i style="width:${share}%;background:${validColor(r.node.color)}"></i></div></span><span style="text-align:right"><b>${money(r.c)}</b><br><small>было ${money(r.p)}</small> ${dl(r.c, r.p)}</span></button>`;
    if (open) {
      const sids = new Set(); subsOf(r.id).forEach(s => { if (cur.sub.has(s.id) || prev.sub.has(s.id)) sids.add(s.id); });
      h += [...sids].map(sid => { const s = cat(sid), c = cur.sub.get(sid) || 0, p = prev.sub.get(sid) || 0; return `<div class="cmp subcmp"><span class="sp">${esc(s.icon)} ${esc(s.name)}</span><span style="text-align:right">${money(c)}<br><small>было ${money(p)}</small> ${dl(c, p)}</span></div>`; }).join('');
      const nosub = round2(r.c - [...sids].reduce((s, id) => s + (cur.sub.get(id) || 0), 0));
      if (nosub > 0) h += `<div class="cmp subcmp"><span class="sp muted">• без подкатегории</span><span>${money(nosub)}</span></div>`;
    }
    return h;
  }).join('');
  const cmp = `<section class="card"><h3>По категориям: ${MSHORT[m]} к ${MSHORT[(m + 11) % 12]}</h3>${table || '<div class="empty">Нет расходов в этом месяце</div>'}<div class="hint">Нажми на категорию — покажу подкатегории. Красное — расходы выросли.</div></section>`;

  // budgets
  const withLim = tops('expense').filter(c => Number(S.budgets[c.id]) > 0);
  const totLim = withLim.reduce((s, c) => s + Number(S.budgets[c.id]), 0), totSp = withLim.reduce((s, c) => s + (cur.cat.get(c.id) || 0), 0);
  const brows = withLim.map(c => {
    const lim = Number(S.budgets[c.id]), sp = cur.cat.get(c.id) || 0, p = sp / lim * 100;
    return `<div style="padding:8px 0"><div class="row"><span>${esc(c.icon)} ${esc(c.name)}</span><span class="sp"></span><b class="${sp > lim ? 'neg' : ''}">${money(sp)}</b><small>/ ${money(lim)}</small></div><div class="bar"><i class="${p > 100 ? 'over' : p > 80 ? 'warn' : ''}" style="width:${Math.min(100, p)}%"></i></div><small>${sp > lim ? 'Перебор ' + money(sp - lim) : 'Осталось ' + money(lim - sp)}</small></div>`;
  }).join('');
  const budget = `<section class="card"><div class="row"><h3 class="sp" style="margin:0">Лимиты на месяц</h3><button class="btn sm" data-act="budgets">Настроить</button></div>
    ${withLim.length ? `<div class="hint">Всего: потрачено ${money(totSp)} из ${money(totLim)}</div>${brows}` : '<div class="hint">Лимиты не заданы. Задай по любой категории — появятся полоски прогресса.</div>'}</section>`;
  const tagRows = (S.tags || []).map(t => {
    const c = tagSum(t.id, iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0)));
    const p = tagSum(t.id, iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0)));
    const all = tagSum(t.id);
    return { t, c, p, all };
  }).filter(r => r.c || r.p || r.all).sort((a, b) => b.c - a.c || b.all - a.all);
  const mxT = Math.max(1, ...tagRows.map(r => r.c));
  const tagBlock = `<section class="card"><h3>По целям: ${MSHORT[m]} к ${MSHORT[(m + 11) % 12]}</h3>
    ${tagRows.map(r => `<button class="cmp" data-act="goto-tag" data-id="${esc(r.t.id)}">${dot(r.t)}<span class="sp"><b>${esc(tagLabel(r.t))}</b><div class="bar"><i style="width:${r.c / mxT * 100}%;background:${validColor(r.t.color)}"></i></div></span><span style="text-align:right"><b>${money(r.c)}</b><br><small>всего ${money(r.all)}</small> ${dl(r.c, r.p)}</span></button>`).join('') || '<div class="empty">Нет расходов с целью в этом месяце</div>'}
    <div class="hint">Цель — отдельное измерение («цель траты»), не категория. Нажми, чтобы открыть разбивку.</div></section>`;
  return hero(`${MONTHS[m]} ${y}`, sub, arrows) + chart + cmp + tagBlock + budget;
}


/* ---- tags ---- */
function renderTags() {
  const ri = rangeInfo();
  const nav = ['month', 'week', 'year'].includes(ui.period);
  const arrows = { l: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="-1" aria-label="Назад">‹</button>`, r: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="1" aria-label="Вперёд">›</button>` };
  if (ui.tagView && tagById(ui.tagView)) return renderTagDetail(ri, arrows);
  let periodTot = 0, allTot = 0;
  const cards = (S.tags || []).map(t => {
    const per = tagSum(t.id, ri.from, ri.to), all = tagSum(t.id);
    periodTot += per; allTot += all;
    const cnt = S.tx.filter(x => x.type === 'expense' && tagsOf(x).includes(t.id)).length;
    const bar = all > 0 ? `<div class="bar" style="height:10px;margin-top:10px"><i style="width:${Math.min(100, per / all * 100)}%;background:${validColor(t.color)}"></i></div>` : '';
    return `<button class="card tcard" data-act="tag-open" data-id="${t.id}" style="width:calc(100% - 28px);text-align:left">
      <div class="row"><span class="dot" style="background:${tint(t.color)};width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:24px">${esc(t.icon)}</span>
        <span class="sp"><b style="font-size:18px">${esc(t.name)}</b>${t.hint ? `<small style="display:block">${esc(t.hint)}</small>` : ''}</span>
        <span style="text-align:right"><b style="font-size:18px">${money(per)}</b><small style="display:block">за период</small></span></div>
      ${bar}
      <div class="row" style="margin-top:8px"><small class="sp">Накоплено за всё время</small><b>${money(all)}</b></div>
      ${cnt ? `<small class="muted">${cnt} операций</small>` : '<small class="muted">Пока нет трат с этой целью</small>'}
    </button>`;
  }).join('');
  const periods = [['month', 'Месяц'], ['week', 'Неделя'], ['year', 'Год'], ['all', 'Всё время'], ['custom', 'Свой период']];
  const filters = `<div class="filters">
    <select data-change="period" aria-label="Период">${periods.map(p => `<option value="${p[0]}" ${ui.period === p[0] ? 'selected' : ''}>${p[1]}</option>`).join('')}</select>
    ${ui.period === 'custom' ? `<input type="date" data-change="from" value="${ri.from}" aria-label="С"><input type="date" data-change="to" value="${ri.to}" aria-label="По">` : ''}
  </div>`;
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Цели за период</small><b>${money(periodTot)}</b></div>
    <div class="hs-row"><div><small>Накоплено всего</small><b>${money(allTot)}</b></div><div><small>Целей</small><b>${(S.tags || []).length}</b></div></div></div>`;
  return hero(esc(ri.label), sub, arrows) + filters + cards +
    `<div class="pad"><button class="btn block" data-act="m-tags">Настроить цели</button></div>
     <div class="hint" style="margin:12px 20px">Цель — это «цель траты», отдельно от категории и подкатегории. Например: глушитель в «Плати по миру» с целью Kawasaki попадает в итог Kawasaki, как и масло для мотоцикла из маркетплейса.</div>`;
}
function renderTagDetail(ri, arrows) {
  const t = tagById(ui.tagView);
  const per = tagSum(t.id, ri.from, ri.to), all = tagSum(t.id);
  let list = S.tx.filter(x => x.type !== 'transfer' && tagsOf(x).includes(t.id) && x.date >= ri.from && x.date <= ri.to).sort(cmpTx);
  let listNote = '';
  if (!list.length) {
    const allList = S.tx.filter(x => x.type !== 'transfer' && tagsOf(x).includes(t.id)).sort(cmpTx);
    if (allList.length) { list = allList; listNote = 'За выбранный период пусто — показываю все операции с этой целью.'; }
  }
  const byCat = new Map();
  list.forEach(x => { if (x.type === 'expense') byCat.set(x.cat, (byCat.get(x.cat) || 0) + x.amount); });
  const rows = [...byCat].map(([id, v]) => ({ id, v: round2(v), node: cat(id) || { name: 'Без категории', icon: '❔', color: '#64748b' } })).sort((a, b) => b.v - a.v);
  const total = round2(rows.reduce((s, d) => s + d.v, 0));
  const sub = `<div class="hero-sum"><div class="hs-main"><small>${esc(tagLabel(t))} за период</small><b>${money(per)}</b></div>
    <div class="hs-row"><div><small>Накоплено всего</small><b>${money(all)}</b></div><div><small>Операций</small><b>${list.length}</b></div></div></div>`;
  const br = `<section class="card"><button class="crumb" data-act="tag-back">‹ Все цели</button>
    ${listNote ? `<div class="hint">${listNote}</div>` : ''}
    <h3>По категориям</h3>
    ${rows.map(d => `<div class="lg">${dot(d.node)}<span class="nm"><b>${esc(d.node.name)}</b><small>${total ? String(Math.round(d.v / total * 1000) / 10).replace('.', ',') : 0}%</small></span><span class="am">${money(d.v)}</span></div>`).join('') || '<div class="empty">Нет расходов с этой целью за период</div>'}
  </section>`;
  let html = '', curDay = '';
  const todayS = iso(new Date()), yest = iso(new Date(Date.now() - 864e5));
  list.forEach((x, i) => {
    if (x.date !== curDay) {
      if (i) html += '</div>';
      curDay = x.date;
      const d = pdate(x.date);
      const nm = x.date === todayS ? 'Сегодня' : x.date === yest ? 'Вчера' : d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' });
      html += `<div class="day"><span>${esc(nm)}</span></div><div class="txs">`;
    }
    html += txRow(x);
  });
  if (list.length) html += '</div>';
  return hero(esc(t.icon + ' ' + t.name), sub, arrows) + br + (html ? `<div class="pad" style="padding-bottom:0"><h3 style="margin:8px 4px 0;font-size:17px">Операции</h3></div>` + html : '<div class="empty">Пока пусто</div>');
}

/* ---- debts ---- */
function renderDebts() {
  let tot = 0, paidTot = 0;
  const cards = S.debts.map(d => {
    const paid = debtPaid(d.id), init = Number(d.initial) || 0, rest = Math.max(0, round2(init - paid));
    tot += rest; paidTot += paid;
    const pct = init > 0 ? Math.min(100, paid / init * 100) : 0;
    const cnt = S.tx.filter(x => x.debtId === d.id).length;
    return `<section class="card"><div class="row"><span style="font-size:26px">${esc(d.icon || '🏦')}</span><b class="sp" style="font-size:18px">${esc(d.name)}</b><b style="font-size:18px">${init > 0 ? money(rest) : '—'}</b></div>
      ${init > 0 ? `<div class="bar" style="height:12px;margin-top:10px"><i style="width:${pct}%"></i></div><div class="row" style="margin-top:6px"><small class="sp">Выплачено ${money(paid)} из ${money(init)}</small><small>${Math.round(pct)}%</small></div>${rest === 0 ? '<div class="pos" style="margin-top:6px">🎉 Долг закрыт!</div>' : ''}` : `<div class="hint">Остаток не указан — нажми «Изменить» и впиши, сколько осталось платить.${paid ? ' Уже внесено платежей: ' + money(paid) : ''}</div>`}
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn primary sp" data-act="debt-pay" data-id="${d.id}">+ Платёж</button><button class="btn" data-act="debt-edit" data-id="${d.id}">Изменить</button></div>
      ${cnt ? `<div class="hint">Платежей: ${cnt} · <a href="#" data-act="debt-hist" data-id="${d.id}" style="color:#6df09b">история</a></div>` : ''}</section>`;
  }).join('');
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Всего осталось выплатить</small><b>${money(tot)}</b></div><div class="hs-row"><div><small>Уже выплачено</small><b class="pos">${money(paidTot)}</b></div><div><small>Долгов</small><b>${S.debts.length}</b></div></div></div>`;
  return hero('Долги', sub) + cards + `<div class="pad"><button class="btn block" data-act="debt-add">+ Добавить долг</button></div><div class="hint" style="margin:12px 20px">Платёж записывается как расход в «Долги и кредиты» и сразу уменьшает остаток. Удалишь операцию — остаток вернётся.</div>`;
}

/* ---- more ---- */
let installEvt = null;
function renderMore() {
  const item = (act, ic, t, s = '') => `<button class="li" data-act="${act}"><span class="ic">${ic}</span><span class="t"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><span class="ar">›</span></button>`;
  return hero('Ещё') + `<div class="pad"><div class="list">
    <div class="li" style="flex-direction:column;align-items:stretch;gap:8px;min-height:auto;padding:12px 14px">
      <span class="t"><b>Ввод суммы</b><small>клавиатура телефона открывается сразу на сумме, категории остаются на экране</small></span>
      <div class="tabs" style="margin:0">
        <button class="${usePhoneKb() ? 'on' : ''}" data-act="amt-mode" data-v="phone">Клавиатура телефона</button>
        <button class="${usePhoneKb() ? '' : 'on'}" data-act="amt-mode" data-v="pad">Своя цифровая</button>
      </div>
    </div>
  </div></div><div class="pad"><div class="list">
    ${item('m-cats', '🗂️', 'Категории', 'иконки, цвета, подкатегории')}
    ${item('m-tags', '🎯', 'Цели', `${(S.tags || []).length} целей — отдельно от категории: Жена, дети, Kawasaki, гараж…`)}
    ${item('m-accs', '👛', 'Счета и переводы', S.settings.showAccounts ? 'включены' : 'скрыты — всё на «Общем» счёте')}
    ${item('m-rules', '🏷️', 'Правила автокатегорий', `${S.rules.length} правил — для импорта CSV`)}
    ${item('budgets', '🎯', 'Лимиты по категориям', 'бюджет на месяц')}
  </div></div><div class="pad"><div class="list">
    ${item('m-import', '📥', 'Импорт CSV', 'выписка из банка, ; или , · UTF-8 / Windows-1251')}
    ${item('m-export', '📤', 'Экспорт в CSV', 'все операции, открывается в Excel')}
    ${item('m-backup', '💾', 'Резервная копия (JSON)', 'скачать всё')}
    ${item('m-restore', '♻️', 'Восстановить из копии', 'заменит текущие данные')}
  </div></div><div class="pad"><div class="list">
    ${installEvt ? item('m-install', '📲', 'Установить приложение', 'на главный экран') : ''}
    ${item('m-demo', '🧪', 'Демо-данные', 'заменит все данные примером')}
    ${item('m-wipe', '🗑️', 'Стереть все данные', 'вернуть начальные категории')}
  </div></div>
  <div class="hint" style="margin:14px 22px">Данные хранятся только на этом устройстве (localStorage). Делай резервную копию — например, раз в неделю.<br>Бюджет v2.2 · ${S.tx.length} операций</div>
  <input type="file" id="restore-file" accept=".json,application/json" hidden>`;
}

/* ---------- quick add ---------- */
let qa = null;
const usePhoneKb = () => (S.settings.amountInput || 'phone') !== 'pad';
function formatAmtDisplay(amount) {
  if (!amount) return '';
  const [i, d] = String(amount).split('.');
  const ig = (i || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  if (d !== undefined) return ig + ',' + d;
  if (String(amount).endsWith('.')) return ig + ',';
  return ig;
}
function parseAmtInput(raw) {
  let s = String(raw || '').replace(/\s|\u00a0/g, '');
  s = s.replace(/[−–—]/g, '-').replace(/[^0-9,.]/g, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc >= 0) s = s.replace(',', '.');
  const trailing = /\.$/.test(s);
  const parts = s.split('.');
  let intp = parts[0] || '';
  if (intp.length > 1) intp = intp.replace(/^0+(?=\d)/, '');
  if (intp.replace(/^0$/, '').length > 10) intp = intp.slice(0, 10);
  let dec = parts[1] !== undefined ? parts[1].slice(0, 2) : undefined;
  let amount = intp;
  if (dec !== undefined) amount += '.' + dec;
  else if (trailing) amount += '.';
  if (amount === '.' || amount === '') amount = '';
  return amount;
}
function syncAmtWidth(el) {
  const n = Math.max(1, (el.value || el.placeholder || '0').length);
  el.style.width = (n + 0.6) + 'ch';
}
function onAmtInput(e) {
  const el = e.target;
  const caret = el.selectionStart;
  const left = el.value.slice(0, caret);
  const dLeft = (left.match(/\d/g) || []).length;
  const sepLeft = /[,.]/.test(left);
  const sepIsLast = /[,.]$/.test(left);
  qa.amount = parseAmtInput(el.value);
  const disp = formatAmtDisplay(qa.amount);
  el.value = disp;
  let pos = disp.length, seen = 0;
  for (let i = 0; i < disp.length; i++) {
    if (/\d/.test(disp[i])) {
      seen++;
      if (seen >= dLeft && !(sepLeft && !sepIsLast && seen === dLeft)) { pos = i + 1; if (seen >= dLeft) break; }
    }
    if (sepIsLast && /[,.]/.test(disp[i]) && seen >= dLeft) { pos = i + 1; break; }
  }
  if (sepIsLast && /[,.]$/.test(disp)) pos = disp.length;
  try { el.setSelectionRange(pos, pos); } catch (err) {}
  syncAmtWidth(el);
  el.classList.toggle('ph', !qa.amount);
  const btn = $('#qa-save'); if (btn) btn.disabled = !(parseFloat(qa.amount) > 0);
}
function paintAmount() {
  const am = $('#qa-amt'); if (!am || !qa) return;
  const phone = am.tagName === 'INPUT';
  am.classList.toggle('ph', !qa.amount);
  am.classList.remove('expense', 'income', 'transfer');
  am.classList.add(qa.type);
  if (phone) {
    if (document.activeElement !== am) {
      am.value = formatAmtDisplay(qa.amount);
      syncAmtWidth(am);
    }
    const btn = $('#qa-save'); if (btn) btn.disabled = !(parseFloat(qa.amount) > 0);
  } else {
    am.innerHTML = (qa.amount ? formatAmtDisplay(qa.amount) : '0') + '<span>₽</span>';
  }
}
function syncViewport() {
  const vv = window.visualViewport;
  const vh = vv ? vv.height : window.innerHeight;
  const vt = vv ? vv.offsetTop : 0;
  const kb = Math.max(0, window.innerHeight - vt - vh);
  document.documentElement.style.setProperty('--kb', kb + 'px');
  const box = $('#qa');
  if (box) {
    box.style.top = vt + 'px';
    box.style.height = vh + 'px';
    box.style.bottom = 'auto';
  }
  const panel = $('.sheet-panel');
  if (panel && $('#sheet') && $('#sheet').classList.contains('open')) {
    panel.style.bottom = kb + 'px';
    panel.style.maxHeight = vh + 'px';
  }
}
function openQA(o = {}) {
  const t = o.edit;
  qa = t ? { mode: 'edit', id: t.id, ts: t.ts, type: t.type, amount: String(t.amount), cat: t.cat || null, sub: t.sub || null, date: t.date, note: t.note || '', acc: t.acc, to: t.to || null, tags: tagsOf(t).slice() }
    : { mode: 'new', type: o.type || 'expense', amount: o.amount ? String(o.amount) : '', cat: o.cat || null, sub: o.sub || null, date: iso(new Date()), note: '', acc: null, to: null, tags: (o.tags || []).slice() };
  if (qa.mode === 'new' && (qa.cat || qa.sub)) applyAutoTag(qa.cat, qa.sub);
  if (qa.type === 'transfer' && !qa.to) setTransferDefaults();
  const phone = usePhoneKb();
  const amt = phone
    ? `<div class="qa-amt-wrap"><div class="qa-amt-inner"><input class="qa-amt" id="qa-amt" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="0" aria-label="Сумма"><span class="qa-rub">₽</span></div></div>`
    : `<div class="qa-amt" id="qa-amt"></div>`;
  const foot = phone
    ? `<div class="qa-bar"><button class="btn primary block" data-act="qa-ok" id="qa-save" disabled>Сохранить</button></div>`
    : `<div class="keypad">${['1','2','3'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}<button class="k-del" data-act="key" data-k="del" aria-label="Стереть">⌫</button>
      ${['4','5','6'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}<button class="k-ok" data-act="qa-ok" aria-label="Сохранить">✓</button>
      ${['7','8','9'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}
      <button data-act="key" data-k=",">,</button><button data-act="key" data-k="0">0</button><button data-act="key" data-k="00">00</button></div>`;
  $('#qa-root').innerHTML = `<div class="qa ${phone ? 'phone' : 'pad'}" id="qa">
    <div class="qa-top"><button class="x" data-act="qa-close" aria-label="Закрыть">✕</button><div class="seg" id="qa-tabs"></div><button class="x" id="qa-del" data-act="qa-del" aria-label="Удалить">🗑</button></div>
    ${amt}
    <div class="qa-scroll">
      <div class="qa-meta"><div class="chips" id="qa-chips"></div><div class="chips tags" id="qa-tags"></div><input class="input note" id="qa-note" placeholder="Заметка (необязательно)" maxlength="200" enterkeyhint="done"></div>
      <div class="qa-grid" id="qa-grid"></div>
    </div>
    ${foot}</div>`;
  $('#qa-note').value = qa.note;
  const inp = $('#qa-amt');
  if (inp && inp.tagName === 'INPUT') {
    inp.addEventListener('input', onAmtInput);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
  }
  document.body.classList.add('qa-open', 'noscroll');
  syncViewport();
  updateQA();
  // Фокус синхронно в том же обработчике жеста «+» / правки / платежа — иначе системная клавиатура на Android не всплывёт.
  if (phone && inp) inp.focus();
}
function closeQA() {
  $('#qa-root').innerHTML = '';
  qa = null;
  document.body.classList.remove('qa-open');
  if (!sheetStack.length) document.body.classList.remove('noscroll');
  document.documentElement.style.setProperty('--kb', '0px');
  const panel = $('.sheet-panel');
  if (panel) { panel.style.bottom = ''; panel.style.maxHeight = ''; }
}
function setTransferDefaults() {
  const has = id => S.accounts.some(a => a.id === id);
  qa.acc = qa.acc || (has('vtb') ? 'vtb' : 'main');
  qa.to = has('yandex') ? 'yandex' : (S.accounts.find(a => a.id !== qa.acc) || {}).id;
}
function amountText() { return formatAmtDisplay(qa.amount) || '0'; }
function updateQA() {
  if (!qa) return;
  const tabs = [['expense', 'Расход'], ['income', 'Доход']];
  if (S.settings.showAccounts || qa.type === 'transfer') tabs.push(['transfer', 'Перевод']);
  $('#qa-tabs').innerHTML = tabs.map(t => `<button class="${t[0]} ${qa.type === t[0] ? 'on' : ''}" data-act="qa-type" data-t="${t[0]}">${t[1]}</button>`).join('');
  paintAmount();
  $('#qa-del').style.visibility = qa.mode === 'edit' ? 'visible' : 'hidden';
  const today = iso(new Date()), yest = iso(new Date(Date.now() - 864e5));
  const other = qa.date !== today && qa.date !== yest;
  const dl = pdate(qa.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: pdate(qa.date).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  let chips = `<button class="chip ${qa.date === today ? 'on' : ''}" data-act="qa-date" data-v="${today}">Сегодня</button><button class="chip ${qa.date === yest ? 'on' : ''}" data-act="qa-date" data-v="${yest}">Вчера</button>
    <label class="chip ${other ? 'on' : ''}">📅 ${other ? esc(dl) : 'Дата'}<input type="date" id="qa-date" value="${qa.date}" data-change="qa-date"></label>`;
  if (S.settings.showAccounts && qa.type !== 'transfer') {
    chips += `<label class="chip ${qa.acc ? 'on' : ''}">👛 ${qa.acc ? esc(account(qa.acc).name) : 'Счёт: авто'}<select data-change="qa-acc"><option value="">Авто</option>${S.accounts.map(a => `<option value="${a.id}" ${qa.acc === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>`;
  }
  $('#qa-chips').innerHTML = chips;
  const box = $('#qa-tags');
  if (qa.type === 'transfer' || !(S.tags || []).length) { box.style.display = 'none'; box.innerHTML = ''; }
  else {
    box.style.display = 'flex';
    box.innerHTML = `<span class="tag-lab">Цель</span>` + S.tags.map(t => {
      const on = (qa.tags || []).includes(t.id);
      return `<button class="tchip ${on ? 'on' : ''}" data-act="qa-tag" data-id="${t.id}" style="${on ? 'border-color:' + validColor(t.color) + ';background:' + tint(t.color) : ''}">${esc(t.icon)} ${esc(t.name)}</button>`;
    }).join('');
  }
  $('#qa-grid').innerHTML = qaGrid();
}
const tile = (act, id, n, on, extra = '') => `<button class="tile ${on ? 'on' : ''}" data-act="${act}" data-id="${esc(id)}"><span class="ti" style="background:${tint(n.color)}">${esc(n.icon)}</span><span class="tn">${esc(n.name)}</span>${n.hint ? `<span class="th">${esc(n.hint)}</span>` : ''}</button>`;
function qaGrid() {
  if (qa.type === 'transfer') {
    const t = (act, cur) => S.accounts.map(a => tile(act, a.id, { name: a.name, icon: a.icon, color: '#6aa9ff' }, cur === a.id)).join('');
    return `<div class="tgroup">Откуда</div>${t('qa-from', qa.acc)}<div class="tgroup">Куда</div>${t('qa-to', qa.to)}<div class="tgroup" style="text-transform:none">Перевод между счетами — это не расход. Нажми «Сохранить».</div>`;
  }
  if (qa.type === 'income') return tops('income').map(c => tile('qa-cat', c.id, c, qa.cat === c.id)).join('');
  if (qa.cat && cat(qa.cat)) {
    const c = cat(qa.cat), subs = subsOf(c.id);
    return `<button class="tile wide" data-act="qa-back"><span>‹</span><span class="ti" style="background:${tint(c.color)};width:34px;height:34px;font-size:20px">${esc(c.icon)}</span><span>${esc(c.name)}</span></button>` +
      subs.map(s => tile('qa-sub', s.id, s, qa.sub === s.id)).join('') +
      `<button class="tile wide" data-act="qa-sub" data-id="" style="min-height:44px"><span class="muted">Без подкатегории</span></button>`;
  }
  return tops('expense').map(c => tile('qa-cat', c.id, c, qa.cat === c.id)).join('');
}
function qaKey(k) {
  let a = qa.amount;
  if (k === 'del') a = a.slice(0, -1);
  else if (k === ',' || k === '.') { if (!a.includes('.')) a = (a || '0') + '.'; }
  else for (const ch of k) {
    if (a.includes('.') && a.split('.')[1].length >= 2) break;
    if (a === '0') a = ch; else if (a.replace('.', '').length < 10) a += ch;
  }
  qa.amount = a; updateQA();
}
function qaFail(msg) {
  const am = $('.qa-amt-wrap') || $('#qa-amt'); am.classList.remove('shake'); void am.offsetWidth; am.classList.add('shake');
  if (navigator.vibrate) navigator.vibrate(60);
  toast(msg);
}
function qaSave(catId, subId) {
  const amount = round2(parseFloat(qa.amount));
  if (!(amount > 0)) return qaFail('Сначала введи сумму');
  qa.note = $('#qa-note').value.trim();
  let tx;
  if (qa.type === 'transfer') {
    if (!qa.acc || !qa.to || qa.acc === qa.to) return qaFail('Выбери два разных счёта');
    tx = { type: 'transfer', date: qa.date, amount, acc: qa.acc, to: qa.to, note: qa.note, tags: [] };
  } else {
    if (!catId) return qaFail('Выбери категорию');
    const c = cat(catId), node = (subId && cat(subId)) || c;
    const acc = S.settings.showAccounts ? (qa.acc || node.acc || c.acc || 'main') : 'main';
    tx = { type: qa.type, date: qa.date, amount, cat: catId, sub: subId || null, acc: S.accounts.some(a => a.id === acc) ? acc : 'main', note: qa.note, tags: (qa.tags || []).filter(id => tagById(id)) };
    if (node.debtId && S.debts.some(d => d.id === node.debtId)) tx.debtId = node.debtId;
  }
  let msg;
  if (qa.mode === 'edit') {
    const i = S.tx.findIndex(x => x.id === qa.id);
    if (i >= 0) S.tx[i] = Object.assign({ id: qa.id, ts: qa.ts }, tx);
    msg = 'Изменено';
    save(); closeQA(); render(); toast(msg);
  } else {
    tx.id = uid(); tx.ts = Date.now();
    S.tx.push(tx); save();
    const n = tx.type === 'transfer' ? 'Перевод' : (nodeOf(tx) || {}).name;
    closeQA();
    // если дата вне текущего периода — перелистнуть, чтобы операция была видна
    const ri = rangeInfo();
    if (ui.period !== 'all' && (tx.date < ri.from || tx.date > ri.to)) { ui.anchor = tx.date; if (ui.period === 'custom') ui.period = 'month'; }
    render();
    toast(`${tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : ''}${money(amount)} · ${n}`, { label: 'Отменить', fn: () => { S.tx = S.tx.filter(x => x.id !== tx.id); save(); render(); } });
  }
}

/* ---------- category editor ---------- */
function openCatEditor(init) { openSheet(catSheet(init)); }
function catSheet(init) {
  const ce = Object.assign({ id: null, parent: null, type: 'expense', name: '', hint: '', icon: '📁', color: COLORS[Math.floor(Math.random() * COLORS.length)], acc: '' }, init);
  const sheetFn = () => {
    const isSub = !!ce.parent, subs = ce.id && !isSub ? subsOf(ce.id) : [];
    const html = `<label class="f">Название</label><input class="input" id="ce-name" value="${esc(ce.name)}" maxlength="40" placeholder="Например: Продукты">
      <label class="f">Пояснение (необязательно)</label><input class="input" id="ce-hint" value="${esc(ce.hint)}" maxlength="40" placeholder="например: мама, бабушка">
      <label class="f">Иконка (эмодзи)</label><input class="input" id="ce-icon" value="${esc(ce.icon)}" maxlength="8" style="font-size:24px;text-align:center;margin-bottom:8px">
      <div class="emojis">${EMOJIS.map(e => `<button data-act="ce-emoji" data-e="${e}" class="${e === ce.icon ? 'on' : ''}">${e}</button>`).join('')}</div>
      <label class="f">Цвет</label><div class="swatches">${COLORS.map(c => `<button class="sw ${c === ce.color ? 'on' : ''}" data-act="ce-color" data-c="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}<input type="color" id="ce-color" value="${validColor(ce.color)}" style="width:40px;height:40px;border:0;background:none;padding:0" data-change="ce-color"></div>
      ${S.settings.showAccounts && ce.type === 'expense' || S.settings.showAccounts && ce.type === 'income' ? `<label class="f">Счёт по умолчанию</label><select class="input" id="ce-acc"><option value="">— не задан —</option>${S.accounts.map(a => `<option value="${a.id}" ${ce.acc === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>` : ''}
      ${!isSub && ce.type === 'expense' ? `<label class="f">Подкатегории</label><div class="list">${subs.map((s, i) => `<div class="li"><button class="row sp" data-act="ce-open" data-id="${s.id}" style="gap:12px;min-height:44px;text-align:left"><span class="ic" style="background:${tint(s.color)}">${esc(s.icon)}</span><span class="t"><b>${esc(s.name)}</b>${s.hint ? `<small>${esc(s.hint)}</small>` : ''}</span></button><button class="mini" data-act="ce-up" data-id="${s.id}">↑</button><button class="mini" data-act="ce-down" data-id="${s.id}">↓</button></div>`).join('') || '<div class="li"><small>Подкатегорий пока нет</small></div>'}</div>
        <button class="btn block" style="margin-top:8px" data-act="ce-addsub">+ Подкатегория</button>` : ''}
      <button class="btn primary block" style="margin-top:18px" data-act="ce-save">Сохранить</button>
      ${ce.id ? `<button class="btn danger block" style="margin-top:10px" data-act="ce-del">Удалить ${isSub ? 'подкатегорию' : 'категорию'}</button>` : ''}`;
    return { title: ce.id ? (isSub ? 'Подкатегория' : 'Категория') : (isSub ? 'Новая подкатегория' : 'Новая категория'), html, mount: () => { sheetFn.ce = ce; } };
  };
  sheetFn.ce = ce;
  return sheetFn;
}
function ceCurrent() { const f = sheetStack[sheetStack.length - 1]; return f && f.ce; }
function ceRead(ce) {
  ce.name = $('#ce-name').value.trim(); ce.hint = $('#ce-hint').value.trim();
  ce.icon = $('#ce-icon').value.trim() || '📁';
  const a = $('#ce-acc'); if (a) ce.acc = a.value;
}
function ceCommit(ce) {
  ceRead(ce);
  if (!ce.name) { toast('Введи название'); return false; }
  ce.color = validColor(ce.color);
  if (ce.id) {
    const c = cat(ce.id); Object.assign(c, { name: ce.name, hint: ce.hint, icon: ce.icon, color: ce.color, acc: ce.acc });
    if (c.debtId) { const d = S.debts.find(x => x.id === c.debtId); if (d) { d.name = c.name; d.icon = c.icon; } }
  } else {
    ce.id = 'c_' + uid();
    S.cats.push({ id: ce.id, name: ce.name, hint: ce.hint, icon: ce.icon, color: ce.color, parent: ce.parent, type: ce.type, acc: ce.acc });
  }
  save(); return true;
}
function moveCat(id, d) {
  const c = cat(id), sibs = S.cats.filter(x => x.parent === c.parent && x.type === c.type);
  const i = sibs.indexOf(c), j = i + d;
  if (j < 0 || j >= sibs.length) return;
  const a = S.cats.indexOf(c), b = S.cats.indexOf(sibs[j]);
  [S.cats[a], S.cats[b]] = [S.cats[b], S.cats[a]]; save();
}
function deleteCat(id) {
  const c = cat(id), ids = [id, ...subsOf(id).map(s => s.id)];
  const used = S.tx.filter(x => ids.includes(x.cat) || ids.includes(x.sub)).length;
  const msg = c.parent ? `Удалить подкатегорию «${c.name}»?${used ? ` ${used} операций останутся в категории «${cat(c.parent).name}» без подкатегории.` : ''}`
    : `Удалить категорию «${c.name}» вместе с подкатегориями?${used ? ` ${used} операций переедут в «Прочее» (или останутся без категории).` : ''}`;
  if (!confirm(msg)) return false;
  const fallback = c.type === 'income' ? cat('inc_other') : cat('other');
  S.tx.forEach(x => {
    if (c.parent) { if (x.sub === id) x.sub = null; }
    else if (ids.includes(x.cat)) { if (fallback && fallback.id !== id) { x.cat = fallback.id; x.sub = null; } else { x.sub = null; } }
  });
  S.cats = S.cats.filter(x => !ids.includes(x.id));
  S.rules = S.rules.filter(r => !ids.includes(r.cat) && !ids.includes(r.sub));
  ids.forEach(i => delete S.budgets[i]);
  S.debts.forEach(d => { if (ids.includes(d.sub)) d.sub = ''; });
  save(); return true;
}
let catTab = 'expense';
function catsSheet() {
  const list = tops(catTab);
  return {
    title: 'Категории',
    html: `<div class="tabs"><button class="${catTab === 'expense' ? 'on' : ''}" data-act="cats-tab" data-t="expense">Расходы</button><button class="${catTab === 'income' ? 'on' : ''}" data-act="cats-tab" data-t="income">Доходы</button></div>
      <div class="list">${list.map(c => `<div class="li"><button class="row sp" data-act="cat-open" data-id="${c.id}" style="gap:12px;min-height:48px;text-align:left"><span class="ic" style="background:${tint(c.color)}">${esc(c.icon)}</span><span class="t"><b>${esc(c.name)}</b><small>${esc(c.hint ? c.hint + ' · ' : '')}${catTab === 'expense' ? subsOf(c.id).length + ' подкат.' : 'доход'}</small></span></button><button class="mini" data-act="cat-up" data-id="${c.id}">↑</button><button class="mini" data-act="cat-down" data-id="${c.id}">↓</button></div>`).join('')}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="cat-new">+ Новая категория</button>`,
  };
}

/* ---------- accounts ---------- */
function accsSheet() {
  return {
    title: 'Счета',
    html: `<div class="list"><label class="li switch" style="cursor:pointer"><span class="t"><b>Показывать счета и переводы</b><small>Выключено — все операции на одном счёте «Общий»</small></span><input type="checkbox" id="acc-toggle" data-change="acc-toggle" ${S.settings.showAccounts ? 'checked' : ''}></label></div>
      <div class="hint">Идея: зарплата → «ВТБ» → алименты с ВТБ → перевод на «Яндекс» (накопительный, ежедневный %). Перевод — это не расход. Проценты от Яндекса записывай как «Прочий доход» на счёт Яндекс.</div>
      <div class="list" style="margin-top:8px">${S.accounts.map(a => `<button class="li" data-act="acc-open" data-id="${a.id}"><span class="ic">${esc(a.icon)}</span><span class="t"><b>${esc(a.name)}</b><small>${esc(a.note || '')}</small></span><b class="${accBalance(a.id) < 0 ? 'neg' : ''}">${money(accBalance(a.id))}</b></button>`).join('')}</div>
      <button class="btn block" style="margin-top:12px" data-act="acc-new">+ Новый счёт</button>`,
  };
}
function accSheet(id) {
  const a = id ? account(id) : { id: null, name: '', icon: '💳', initial: 0, note: '' };
  const fn = () => ({
    title: id ? 'Счёт' : 'Новый счёт',
    html: `<label class="f">Название</label><input class="input" id="ac-name" value="${esc(a.name)}" maxlength="30">
      <label class="f">Иконка</label><input class="input" id="ac-icon" value="${esc(a.icon)}" maxlength="8" style="font-size:24px;text-align:center">
      <label class="f">Начальный остаток, ₽</label><input class="input" id="ac-init" inputmode="decimal" value="${a.initial || ''}" placeholder="0">
      <label class="f">Заметка</label><input class="input" id="ac-note" value="${esc(a.note || '')}" maxlength="60">
      <button class="btn primary block" style="margin-top:18px" data-act="ac-save">Сохранить</button>
      ${id && id !== 'main' ? '<button class="btn danger block" style="margin-top:10px" data-act="ac-del">Удалить счёт</button>' : ''}`,
  });
  fn.accId = id; return fn;
}

/* ---------- budgets ---------- */

/* ---------- tags editor ---------- */
function tagsSheet() {
  return {
    title: 'Цели',
    html: `<div class="hint">Цель траты — отдельно от категории и подкатегории. Её можно поставить на любую операцию. Можно выбрать несколько.</div>
      <div class="list">${(S.tags || []).map(t => `<div class="li"><button class="row sp" data-act="tag-edit" data-id="${t.id}" style="gap:12px;min-height:48px;text-align:left"><span class="ic" style="background:${tint(t.color)}">${esc(t.icon)}</span><span class="t"><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}</span></button><button class="mini" data-act="tag-up" data-id="${t.id}">↑</button><button class="mini" data-act="tag-down" data-id="${t.id}">↓</button></div>`).join('') || '<div class="li"><small>Целей пока нет</small></div>'}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="tag-new">+ Новая цель</button>`,
  };
}
function tagEditSheet(init) {
  const te = Object.assign({ id: null, name: '', hint: '', icon: '🏷️', color: COLORS[Math.floor(Math.random() * COLORS.length)] }, init || {});
  const fn = () => ({
    title: te.id ? 'Цель' : 'Новая цель',
    html: `<label class="f">Название</label><input class="input" id="te-name" value="${esc(te.name)}" maxlength="40" placeholder="Например: Дача">
      <label class="f">Пояснение (необязательно)</label><input class="input" id="te-hint" value="${esc(te.hint)}" maxlength="40" placeholder="например: Рязань">
      <label class="f">Иконка</label><input class="input" id="te-icon" value="${esc(te.icon)}" maxlength="8" style="font-size:24px;text-align:center;margin-bottom:8px">
      <div class="emojis">${EMOJIS.map(e => `<button data-act="te-emoji" data-e="${e}" class="${e === te.icon ? 'on' : ''}">${e}</button>`).join('')}</div>
      <label class="f">Цвет</label><div class="swatches">${COLORS.map(c => `<button class="sw ${c === te.color ? 'on' : ''}" data-act="te-color" data-c="${c}" style="background:${c}"></button>`).join('')}<input type="color" id="te-color" value="${validColor(te.color)}" style="width:40px;height:40px;border:0;background:none;padding:0" data-change="te-color"></div>
      <button class="btn primary block" style="margin-top:18px" data-act="te-save">Сохранить</button>
      ${te.id ? '<button class="btn danger block" style="margin-top:10px" data-act="te-del">Удалить цель</button>' : ''}`,
    mount: () => { fn.te = te; },
  });
  fn.te = te; return fn;
}
function teCurrent() { const f = sheetStack[sheetStack.length - 1]; return f && f.te; }
function moveTag(id, d) {
  const i = S.tags.findIndex(t => t.id === id), j = i + d;
  if (i < 0 || j < 0 || j >= S.tags.length) return;
  [S.tags[i], S.tags[j]] = [S.tags[j], S.tags[i]]; save();
}

function budgetsSheet() {
  return {
    title: 'Лимиты на месяц',
    html: `<div class="hint">Пусто или 0 — без лимита. Прогресс виден на «Отчётах» и в списке категорий.</div><div class="list">${tops('expense').map(c => `<div class="li"><span class="ic" style="background:${tint(c.color)}">${esc(c.icon)}</span><span class="t"><b>${esc(c.name)}</b></span><input class="input" data-bud="${c.id}" inputmode="numeric" placeholder="без лимита" value="${S.budgets[c.id] || ''}" style="width:130px;text-align:right;min-height:44px"></div>`).join('')}</div>
      <button class="btn primary block" style="margin-top:16px" data-act="bud-save">Сохранить</button>`,
  };
}

/* ---------- debts ---------- */
function debtSheet(id) {
  const d = id ? S.debts.find(x => x.id === id) : { name: '', icon: '🏦', initial: 0 };
  const paid = id ? debtPaid(id) : 0, rest = id ? Math.max(0, round2((Number(d.initial) || 0) - paid)) : 0;
  const fn = () => ({
    title: id ? d.name : 'Новый долг',
    html: `<label class="f">Название</label><input class="input" id="db-name" value="${esc(d.name)}" maxlength="40" placeholder="Например: Кредитка">
      <label class="f">Иконка</label><input class="input" id="db-icon" value="${esc(d.icon || '🏦')}" maxlength="8" style="font-size:24px;text-align:center">
      <label class="f">Остаток долга сейчас, ₽</label><input class="input" id="db-rest" inputmode="decimal" value="${rest || ''}" placeholder="0">
      <div class="hint">${id ? `Уже выплачено через приложение: ${money(paid)}. Остаток можно менять в любой момент.` : 'Будет создана подкатегория в «Долги и кредиты» — платежи по ней уменьшают остаток.'}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="db-save">Сохранить</button>
      ${id ? '<button class="btn danger block" style="margin-top:10px" data-act="db-del">Удалить долг</button>' : ''}`,
  });
  fn.debtId = id; return fn;
}
function histSheet(id) {
  const d = S.debts.find(x => x.id === id);
  return () => { const l = S.tx.filter(x => x.debtId === id).sort(cmpTx); return { title: 'Платежи: ' + d.name, html: l.length ? `<div class="list">${l.map(x => `<button class="li" data-act="edit" data-id="${x.id}"><span class="t"><b>${x.date.split('-').reverse().join('.')}</b><small>${esc(x.note || '')}</small></span><b>${money(x.amount)}</b></button>`).join('')}</div>` : '<div class="empty">Платежей нет</div>' }; };
}

/* ---------- rules ---------- */
function autoCat(text, type) {
  const t = String(text || '').toLowerCase();
  for (const r of S.rules) {
    if (!r.kw || !t.includes(r.kw.toLowerCase())) continue;
    const c = cat(r.cat); if (!c || c.type !== type) continue;
    return { cat: c.id, sub: r.sub && cat(r.sub) && cat(r.sub).parent === c.id ? r.sub : null };
  }
  return type === 'income' ? { cat: 'inc_other', sub: null } : { cat: 'other', sub: null };
}
const catOpts = (sel) => ['expense', 'income'].map(t => `<optgroup label="${t === 'expense' ? 'Расходы' : 'Доходы'}">${tops(t).map(c => `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</optgroup>`).join('');
function rulesSheet() {
  return {
    title: 'Правила категорий',
    html: `<div class="hint">Если в описании операции есть слово — она получит эту категорию. Сверху вниз, первое совпадение выигрывает. Без совпадений: расход → «Прочее», доход → «Прочий доход».</div>
      <div class="list">${S.rules.map(r => `<div class="rule" data-rule="${r.id}"><input class="input" data-r="kw" value="${esc(r.kw)}" placeholder="слово из описания"><select class="input" data-r="cat">${catOpts(r.cat)}</select>
        <select class="input" data-r="sub"><option value="">— без подкатегории —</option>${subsOf(r.cat).map(s => `<option value="${s.id}" ${r.sub === s.id ? 'selected' : ''}>${esc(s.icon + ' ' + s.name)}</option>`).join('')}</select><button class="btn danger sm" data-act="rule-del" data-id="${r.id}" style="min-height:44px">Удалить</button></div>`).join('') || '<div class="li"><small>Правил нет</small></div>'}</div>
      <button class="btn primary block" style="margin-top:12px" data-act="rule-add">+ Правило</button>
      <button class="btn block" style="margin-top:8px" data-act="rule-apply">Применить к операциям в «Прочее»</button>`,
  };
}

/* ---------- CSV import ---------- */
let imp = null;
function decodeBuf(buf) {
  let text, enc = 'UTF-8';
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { text = new TextDecoder('windows-1251').decode(buf); enc = 'Windows-1251'; }
  return { text: text.replace(/^\uFEFF/, ''), enc };
}
function detectDelim(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim()).slice(0, 8);
  let best = ';', bs = -1;
  for (const d of [';', '\t', ',', '|']) {
    const counts = lines.map(l => { let q = false, n = 0; for (const ch of l) { if (ch === '"') q = !q; else if (ch === d && !q) n++; } return n; });
    const min = Math.min(...counts), score = min * 10 + (counts.every(c => c === counts[0]) ? 1 : 0);
    if (min > 0 && score > bs) { bs = score; best = d; }
  }
  return best;
}
function parseCSV(text, delim) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(c => c.trim())) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some(c => c.trim())) rows.push(row);
  return rows;
}
function ymdOk(y, m, d) { y = +y; m = +m; d = +d; const dt = new Date(y, m - 1, d); return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null; }
function parseDateStr(s) {
  s = String(s || '').trim(); let m;
  if ((m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/))) return ymdOk(m[1], m[2], m[3]);
  if ((m = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)/))) return ymdOk(m[3].length === 2 ? 2000 + +m[3] : m[3], m[2], m[1]);
  return null;
}
function parseAmount(s) {
  s = String(s ?? '').replace(/[−–—]/g, '-').replace(/[^0-9,.\-+]/g, '');
  if (!/\d/.test(s)) return NaN;
  const neg = s.includes('-'); s = s.replace(/[-+]/g, '');
  const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) s = lc > ld ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (lc >= 0) s = (s.match(/,/g).length > 1) ? s.replace(/,/g, '') : s.replace(',', '.');
  else if ((s.match(/\./g) || []).length > 1) s = s.replace(/\./g, '');
  const v = parseFloat(s); return neg ? -v : v;
}
function impSetup(text, enc, name) {
  const delim = detectDelim(text), rows = parseCSV(text, delim);
  if (!rows.length) { toast('Файл пустой'); return; }
  const cols = Math.max(...rows.map(r => r.length));
  const first = rows[0];
  const header = !first.some(c => parseDateStr(c)) && !first.some(c => /^[-+−]?\d[\d\s.,]*$/.test(String(c).trim()));
  const map = { date: -1, amount: -1, desc: -1 };
  const body = rows.slice(header ? 1 : 0, 60);
  if (header) first.forEach((h, i) => {
    const t = h.toLowerCase();
    if (map.date < 0 && /дата|date/.test(t)) map.date = i;
    else if (map.amount < 0 && /сумм|amount|sum|итого|debit|списан/.test(t)) map.amount = i;
    else if (map.desc < 0 && /описан|назнач|получат|коммент|descr|memo|detail|мерчант|merchant|наимен|операц/.test(t)) map.desc = i;
  });
  const rate = (i, f) => body.length ? body.filter(r => f(r[i] || '')).length / body.length : 0;
  if (map.date < 0) { let b = 0.5; for (let i = 0; i < cols; i++) { const r = rate(i, parseDateStr); if (r > b) { b = r; map.date = i; } } }
  if (map.amount < 0) { let b = 0.5; for (let i = 0; i < cols; i++) { if (i === map.date) continue; const r = rate(i, c => /^[\s\d.,\-−+₽a-zA-Zр]+$/.test(c) && !parseDateStr(c) && isFinite(parseAmount(c))); if (r > b) { b = r; map.amount = i; } } }
  if (map.desc < 0) { let b = 0; for (let i = 0; i < cols; i++) { if (i === map.date || i === map.amount) continue; const l = body.reduce((s, r) => s + (r[i] || '').length, 0); if (l > b) { b = l; map.desc = i; } } }
  const sign = rows.slice(header ? 1 : 0).some(r => parseAmount(r[map.amount]) < 0) ? 'sign' : 'allexp';
  imp = { name, enc, delim, rows, header, map, sign, skipDup: true, cols };
}
function impItems() {
  const dupSet = new Set(S.tx.map(x => `${x.date}|${x.type}|${x.amount}|${(x.note || '').toLowerCase()}`));
  const items = []; let bad = 0, dup = 0;
  imp.rows.slice(imp.header ? 1 : 0).forEach(r => {
    const date = imp.map.date >= 0 ? parseDateStr(r[imp.map.date]) : null, a = imp.map.amount >= 0 ? parseAmount(r[imp.map.amount]) : NaN;
    if (!date || !isFinite(a) || a === 0) { bad++; return; }
    let type;
    if (imp.sign === 'sign') type = a < 0 ? 'expense' : 'income';
    else if (imp.sign === 'inv') type = a > 0 ? 'expense' : 'income';
    else if (imp.sign === 'allinc') type = 'income'; else type = 'expense';
    const amount = round2(Math.abs(a)), note = (imp.map.desc >= 0 ? (r[imp.map.desc] || '') : '').replace(/\s+/g, ' ').trim().slice(0, 200);
    const c = autoCat(note, type);
    const key = `${date}|${type}|${amount}|${note.toLowerCase()}`;
    const isDup = dupSet.has(key); if (isDup) dup++;
    items.push({ date, type, amount, note, cat: c.cat, sub: c.sub, dup: isDup });
  });
  return { items, bad, dup };
}
function importSheet() {
  if (!imp) return { title: 'Импорт CSV', html: `<div class="hint">Выбери файл выписки (.csv). Разделитель ; или , и кодировка UTF-8 / Windows-1251 определятся сами. Дальше — сопоставление колонок и предпросмотр.</div>
    <label class="btn primary block" style="margin-top:8px">Выбрать файл CSV<input type="file" accept=".csv,.txt,text/csv,text/plain" hidden data-change="imp-file"></label>
    <button class="btn block" style="margin-top:10px" data-act="m-rules">Правила автокатегорий →</button>` };
  const { items, bad, dup } = impItems();
  const colOpt = (sel, none) => (none ? `<option value="-1" ${sel < 0 ? 'selected' : ''}>— нет —</option>` : '') + Array.from({ length: imp.cols }, (_, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${i + 1}: ${esc(((imp.header ? imp.rows[0][i] : imp.rows[0][i]) || '').slice(0, 24))}</option>`).join('');
  const use = items.filter(i => !(imp.skipDup && i.dup));
  const label = it => { const c = cat(it.cat), s = it.sub && cat(it.sub); return esc((s || c).icon + ' ' + (s ? s.name : c.name)); };
  return {
    title: 'Импорт CSV',
    html: `<div class="hint">${esc(imp.name)} · ${imp.enc} · разделитель «${imp.delim === '\t' ? 'TAB' : imp.delim}» · строк: ${imp.rows.length}</div>
      <label class="switch" style="display:flex;min-height:46px"><span>Первая строка — заголовок</span><input type="checkbox" data-change="imp-header" ${imp.header ? 'checked' : ''} style="width:26px;height:26px;accent-color:#22b35e"></label>
      <label class="f">Колонка «Дата»</label><select class="input" data-change="imp-map" data-k="date">${colOpt(imp.map.date, true)}</select>
      <label class="f">Колонка «Сумма»</label><select class="input" data-change="imp-map" data-k="amount">${colOpt(imp.map.amount, true)}</select>
      <label class="f">Колонка «Описание»</label><select class="input" data-change="imp-map" data-k="desc">${colOpt(imp.map.desc, true)}</select>
      <label class="f">Знак суммы</label><select class="input" data-change="imp-sign">${[['sign', 'Минус — расход, плюс — доход'], ['inv', 'Плюс — расход, минус — доход'], ['allexp', 'Всё — расходы'], ['allinc', 'Всё — доходы']].map(o => `<option value="${o[0]}" ${imp.sign === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select>
      <label class="switch" style="display:flex;min-height:46px;margin-top:6px"><span>Пропускать дубликаты (${dup})</span><input type="checkbox" data-change="imp-dup" ${imp.skipDup ? 'checked' : ''} style="width:26px;height:26px;accent-color:#22b35e"></label>
      <div class="card" style="margin:8px 0 0;padding:10px"><b>К импорту: ${use.length}</b> <small>· не распознано строк: ${bad}</small>
      <table class="pv"><tr><th>Дата</th><th>Описание → категория</th><th class="r">₽</th></tr>${use.slice(0, 12).map(i => `<tr><td>${i.date.slice(5).split('-').reverse().join('.')}</td><td>${esc(i.note.slice(0, 40))}<br><small>${label(i)}</small></td><td class="r ${i.type === 'income' ? 'pos' : ''}">${i.type === 'income' ? '+' : '−'}${nf.format(i.amount)}</td></tr>`).join('')}</table>${use.length > 12 ? `<small>…и ещё ${use.length - 12}</small>` : ''}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="imp-go" ${use.length ? '' : 'disabled'}>Импортировать ${use.length}</button>
      <button class="btn block" style="margin-top:8px" data-act="imp-reset">Другой файл</button>
      <button class="btn block" style="margin-top:8px" data-act="m-rules">Правила автокатегорий →</button>`,
  };
}

/* ---------- export / backup ---------- */
function download(name, text, mime) {
  const blob = new Blob([text], { type: mime }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function exportCSV() {
  const q = v => { v = String(v ?? ''); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const rows = [['Дата', 'Тип', 'Категория', 'Подкатегория', 'Сумма', 'Счёт', 'Куда', 'Заметка', 'цель']];
  [...S.tx].sort(cmpTx).forEach(x => {
    const c = cat(x.cat), s = cat(x.sub);
    const signed = x.type === 'expense' ? -x.amount : x.amount;
    rows.push([x.date.split('-').reverse().join('.'), { expense: 'Расход', income: 'Доход', transfer: 'Перевод' }[x.type], c ? c.name : '', s ? s.name : '', String(signed).replace('.', ','), account(x.acc).name, x.to ? account(x.to).name : '', x.note || '', tagsOf(x).map(id => tagLabel(tagById(id))).join(', ')]);
  });
  download(`budget-${iso(new Date())}.csv`, '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
  toast(`Экспортировано: ${S.tx.length}`);
}
function exportJSON() {
  download(`budget-backup-${iso(new Date())}.json`, JSON.stringify({ app: 'budget-tracker', version: 2, exported: new Date().toISOString(), data: S }, null, 1), 'application/json');
  toast('Резервная копия скачана');
}
function restoreFromFile(file) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result), d = j && j.data ? j.data : j;
      if (!d || !Array.isArray(d.tx) || !Array.isArray(d.cats)) throw new Error('это не копия «Бюджета»');
      if (!confirm(`Заменить текущие данные копией? В копии: ${d.tx.length} операций. Текущие данные будут потеряны.`)) return;
      S = migrate(d); save(); render(); toast('Данные восстановлены');
    } catch (e) { toast('Не удалось восстановить: ' + e.message); }
  };
  fr.readAsText(file);
}

/* ---------- demo ---------- */
function loadDemo() {
  S = seedData(); S.settings.showAccounts = true; S.accounts.find(a => a.id === 'vtb').initial = 140000; S.accounts.find(a => a.id === 'yandex').initial = 60000;
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const ri = (a, b) => Math.round((a + rnd() * (b - a)) / 10) * 10;
  const now = new Date(), tx = [];
  const add = (date, type, cat_, sub, amount, note = '', acc = 'vtb', tags) => {
    const c = cat(cat_), s = sub && cat(sub), node = s || c;
    const auto = autoTagFor(cat_, sub);
    tx.push({ id: uid() + tx.length, ts: tx.length, type, date: iso(date), amount, cat: cat_, sub: sub || null, acc, note, debtId: node && node.debtId, tags: tags && tags.length ? tags : (auto ? [auto] : []) });
  };
  for (let k = 3; k >= 0; k--) {
    const first = new Date(now.getFullYear(), now.getMonth() - k, 1), last = k === 0 ? now.getDate() : new Date(now.getFullYear(), now.getMonth() - k + 1, 0).getDate();
    const D = d => new Date(first.getFullYear(), first.getMonth(), d);
    if (last >= 5) { add(D(5), 'income', 'inc_salary', null, 92000, 'Зарплата'); add(D(5), 'expense', 'bills', 'bills_s2', 28000, 'Алименты'); add(D(5), 'expense', 'bills', 'bills_s1', 700, 'Интернет'); }
    if (last >= 6) tx.push({ id: uid() + 'tr' + k, ts: 999, type: 'transfer', date: iso(D(6)), amount: 30000, acc: 'vtb', to: 'yandex', note: 'на накопительный' });
    if (last >= 20) add(D(20), 'income', 'inc_salary', null, 68000, 'Аванс');
    if (last >= 3) add(D(3), 'expense', 'bills', 'bills_s0', 650, 'МТС');
    if (last >= 10) add(D(10), 'expense', 'debts', 'debts_ozon', 4500, 'Платёж Ozon');
    if (last >= 12) add(D(12), 'expense', 'debts', 'debts_split', 3000, 'Сплит');
    if (k === 0) add(D(Math.min(2, last)), 'expense', 'world', 'world_s0', 70000, 'Глушитель', 'vtb', ['tag_kawa']);
    if (k === 2) add(D(Math.min(11, last)), 'expense', 'world', 'world_s0', 12000, 'Экипировка', 'vtb', ['tag_kawa']);
    add(D(Math.min(4, last)), 'expense', 'market', 'market_s0', 2400, 'Масло для мотоцикла', 'vtb', ['tag_kawa']);
    add(D(Math.min(3, last)), 'expense', 'market', 'market_s0', 3200, 'Инструмент для гаража', 'vtb', ['tag_garage']);
    add(D(Math.min(5, last)), 'expense', 'other', null, ri(800, 2500), 'Хозтовары домой', 'vtb', ['tag_home']);
    if (last >= 14) { add(D(14), 'expense', 'world', 'world_s1', 3000, 'Grok'); add(D(8), 'expense', 'world', 'world_s0', 4500, 'FK Moto'); }
    if (last >= 22) add(D(22), 'income', 'inc_other', null, 1900 + ri(0, 600), 'Проценты Яндекс', 'yandex');
    for (let d = 1; d <= last; d++) {
      if (rnd() < 0.85) add(D(d), 'expense', 'shops', 'shops_s0', ri(300, 2200), 'Пятёрочка');
      if (rnd() < 0.5) add(D(d), 'expense', 'shops', 'shops_s1', ri(150, 360), 'Кофе');
      if (rnd() < 0.25) add(D(d), 'expense', 'shops', 'shops_s2', ri(280, 520), 'Шаурма');
      if (rnd() < 0.14) add(D(d), 'expense', 'market', ['market_s0', 'market_s1', 'market_s2', 'market_s3'][Math.floor(rnd() * 4)], ri(600, 5500), 'Ozon');
      if (rnd() < 0.10) add(D(d), 'expense', 'wife', ['wife_s0', 'wife_s1', 'wife_s2', 'wife_s3'][Math.floor(rnd() * 4)], ri(1500, 9000), '');
      if (rnd() < 0.08) add(D(d), 'expense', 'kids', rnd() < 0.55 ? 'kids_s0' : 'kids_s1', ri(500, 3500), '');
      if (rnd() < 0.06) add(D(d), 'expense', 'family', ['family_s0', 'family_s1', 'family_s2'][Math.floor(rnd() * 3)], ri(800, 4000), '');
      if (rnd() < 0.07) add(D(d), 'expense', 'office', ['office_s0', 'office_s1', 'office_s2'][Math.floor(rnd() * 3)], ri(200, 1800), 'командировка');
      if (rnd() < 0.05) add(D(d), 'expense', 'other', null, ri(300, 2500), '');
    }
  }
  S.tx = tx;
  const targets = { d_ozon: 28000, d_split: 16000 };
  S.debts.forEach(d => { d.initial = targets[d.id] + debtPaid(d.id); });
  S.budgets = { shops: 28000, market: 15000, wife: 20000, bills: 32000 };
  ui.period = 'month'; ui.anchor = iso(new Date()); ui.cat = ''; ui.sub = '';
  save();
}

/* ---------- events ---------- */
const val = id => ($(id) || {}).value;
function act(a, el) {
  const id = el.dataset.id;
  switch (a) {
    case 'nav': ui.screen = el.dataset.s; render(); window.scrollTo(0, 0); break;
    case 'add': openQA(); break;
    case 'shift': shiftAnchor(+el.dataset.d, ui.period); render(); break;
    case 'rshift': shiftAnchor(+el.dataset.d, 'month'); render(); break;
    case 'rgo': ui.anchor = `${el.dataset.y}-${pad(+el.dataset.m + 1)}-01`; render(); break;
    case 'rtoggle': ui.repOpen[id] = !ui.repOpen[id]; render(); break;
    case 'slice':
      if (!ui.cat) { ui.cat = id; ui.sub = ''; }
      else ui.sub = ui.sub === id ? '' : (id === '_none' ? '' : id);
      ui.limit = 60; render(); break;
    case 'drill-up': if (ui.sub) ui.sub = ''; else ui.cat = ''; render(); break;
    case 'more-tx': ui.limit += 60; render(); break;
    case 'edit': { const x = S.tx.find(t => t.id === id); if (x) openQA({ edit: x }); break; }
    /* quick add */
    case 'qa-close': closeQA(); break;
    case 'qa-type': if (qa.type !== el.dataset.t) { qa.type = el.dataset.t; qa.cat = null; qa.sub = null; if (qa.type === 'transfer') { qa.acc = null; setTransferDefaults(); } else if (qa.mode === 'new') qa.acc = null; updateQA(); } break;
    case 'key': qaKey(el.dataset.k); break;
    case 'qa-date': qa.date = el.dataset.v; updateQA(); break;
    case 'qa-cat': {
      if (qa.type === 'income') { qa.cat = id; applyAutoTag(id, null); qaSave(id, null); break; }
      qa.cat = id; qa.sub = null;
      applyAutoTag(id, null);
      if (!subsOf(id).length) qaSave(id, null); else updateQA();
      break;
    }
    case 'qa-sub': applyAutoTag(qa.cat, id || null); qaSave(qa.cat, id || null); break;
    case 'qa-back': {
      const was = autoTagFor(qa.cat, qa.sub);
      qa.cat = null; qa.sub = null;
      if (was && qa.tags.length === 1 && qa.tags[0] === was) qa.tags = [];
      updateQA(); break;
    }
    case 'qa-tag': {
      const i = (qa.tags || []).indexOf(id);
      if (i >= 0) qa.tags.splice(i, 1); else (qa.tags || (qa.tags = [])).push(id);
      updateQA(); break;
    }
    case 'qa-from': qa.acc = id; if (qa.to === id) qa.to = (S.accounts.find(x => x.id !== id) || {}).id; updateQA(); break;
    case 'qa-to': qa.to = id; if (qa.acc === id) qa.acc = (S.accounts.find(x => x.id !== id) || {}).id; updateQA(); break;
    case 'qa-ok': qaSave(qa.cat, qa.sub); break;
    case 'qa-del': if (confirm('Удалить операцию?')) { const x = S.tx.find(t => t.id === qa.id); S.tx = S.tx.filter(t => t.id !== qa.id); save(); closeQA(); if (sheetStack.length) refreshSheet(); render(); toast('Удалено', { label: 'Вернуть', fn: () => { if (x) { S.tx.push(x); save(); render(); } } }); } break;
    /* sheets */
    case 'sheet-close': closeSheet(); break;
    case 'sheet-pop': popSheet(); break;
    case 'm-cats': openSheet(catsSheet); break;
    case 'm-tags': openSheet(tagsSheet); break;
    case 'tag-open': ui.tagView = id; ui.screen = 'tags'; render(); window.scrollTo(0, 0); break;
    case 'tag-back': ui.tagView = ''; render(); window.scrollTo(0, 0); break;
    case 'goto-tag': ui.tagView = id; ui.screen = 'tags'; render(); window.scrollTo(0, 0); break;
    case 'tag-edit': openSheet(tagEditSheet(Object.assign({}, tagById(id)))); break;
    case 'tag-new': openSheet(tagEditSheet(null)); break;
    case 'tag-up': moveTag(id, -1); refreshSheet(); break;
    case 'tag-down': moveTag(id, 1); refreshSheet(); break;
    case 'te-emoji': { const te = teCurrent(); te.icon = el.dataset.e; $('#te-icon').value = te.icon; document.querySelectorAll('.emojis button').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'te-color': { const te = teCurrent(); te.color = el.dataset.c; $('#te-color').value = te.color; document.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'te-save': {
      const te = teCurrent(); te.name = ($('#te-name') || {}).value.trim(); te.hint = ($('#te-hint') || {}).value.trim(); te.icon = ($('#te-icon') || {}).value.trim() || '🏷️'; te.color = validColor(te.color);
      if (!te.name) { toast('Введи название'); break; }
      if (te.id) Object.assign(tagById(te.id), { name: te.name, hint: te.hint, icon: te.icon, color: te.color });
      else S.tags.push({ id: 'tag_' + uid(), name: te.name, hint: te.hint, icon: te.icon, color: te.color });
      save(); popSheet(); break;
    }
    case 'te-del': {
      const te = teCurrent(); if (!te || !te.id) break;
      const n = S.tx.filter(x => tagsOf(x).includes(te.id)).length;
      if (!confirm(`Удалить цель «${te.name}»?${n ? ` Она снимется с ${n} операций.` : ''}`)) break;
      S.tx.forEach(x => { if (Array.isArray(x.tags)) x.tags = x.tags.filter(t => t !== te.id); });
      S.tags = S.tags.filter(t => t.id !== te.id);
      if (ui.tag === te.id) ui.tag = ''; if (ui.tagView === te.id) ui.tagView = '';
      save(); popSheet(); break;
    }
    case 'cats-tab': catTab = el.dataset.t; refreshSheet(); break;
    case 'cat-open': openCatEditor(Object.assign({}, cat(id))); break;
    case 'cat-new': openCatEditor({ type: catTab }); break;
    case 'cat-up': moveCat(id, -1); refreshSheet(); break;
    case 'cat-down': moveCat(id, 1); refreshSheet(); break;
    case 'ce-emoji': { const ce = ceCurrent(); ce.icon = el.dataset.e; $('#ce-icon').value = ce.icon; document.querySelectorAll('.emojis button').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'ce-color': { const ce = ceCurrent(); ce.color = el.dataset.c; $('#ce-color').value = ce.color; document.querySelectorAll('.sw').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'ce-save': { const ce = ceCurrent(); if (ceCommit(ce)) popSheet(); break; }
    case 'ce-addsub': { const ce = ceCurrent(); if (!ceCommit(ce)) break; openCatEditor({ parent: ce.id, type: ce.type, color: cat(ce.id).color }); break; }
    case 'ce-open': { const ce = ceCurrent(); if (!ceCommit(ce)) break; openCatEditor(Object.assign({}, cat(id))); break; }
    case 'ce-up': case 'ce-down': { const ce = ceCurrent(); if (!ceCommit(ce)) break; moveCat(id, a === 'ce-up' ? -1 : 1); refreshSheet(); break; }
    case 'ce-del': { const ce = ceCurrent(); if (deleteCat(ce.id)) popSheet(); break; }
    case 'amt-mode': S.settings.amountInput = el.dataset.v === 'pad' ? 'pad' : 'phone'; save(); render(); break;
    case 'm-accs': openSheet(accsSheet); break;
    case 'acc-open': openSheet(accSheet(id)); break;
    case 'acc-new': openSheet(accSheet(null)); break;
    case 'ac-save': {
      const f = sheetStack[sheetStack.length - 1], name = val('#ac-name').trim();
      if (!name) { toast('Введи название'); break; }
      const data = { name, icon: val('#ac-icon').trim() || '💳', initial: parseAmount(val('#ac-init')) || 0, note: val('#ac-note').trim() };
      if (f.accId) Object.assign(account(f.accId), data); else S.accounts.push(Object.assign({ id: 'a_' + uid() }, data));
      save(); popSheet(); break;
    }
    case 'ac-del': {
      const f = sheetStack[sheetStack.length - 1], n = S.tx.filter(x => x.acc === f.accId || x.to === f.accId).length;
      if (!confirm(`Удалить счёт?${n ? ` ${n} операций перейдут на «Общий».` : ''}`)) break;
      S.tx.forEach(x => { if (x.acc === f.accId) x.acc = 'main'; if (x.to === f.accId) x.to = 'main'; });
      S.tx = S.tx.filter(x => !(x.type === 'transfer' && x.acc === x.to));
      S.accounts = S.accounts.filter(x => x.id !== f.accId); save(); popSheet(); break;
    }
    case 'budgets': openSheet(budgetsSheet); break;
    case 'bud-save': { document.querySelectorAll('[data-bud]').forEach(i => { const v = parseAmount(i.value); if (v > 0) S.budgets[i.dataset.bud] = v; else delete S.budgets[i.dataset.bud]; }); save(); popSheet(); toast('Лимиты сохранены'); break; }
    case 'm-rules': if (sheetStack[sheetStack.length - 1] !== rulesSheet) openSheet(rulesSheet); break;
    case 'rule-add': S.rules.push({ id: uid(), kw: '', cat: 'other', sub: '' }); save(); refreshSheet(); break;
    case 'rule-del': S.rules = S.rules.filter(r => r.id !== id); save(); refreshSheet(); break;
    case 'rule-apply': {
      let n = 0; S.tx.forEach(x => { if (x.type !== 'transfer' && (x.cat === 'other' || x.cat === 'inc_other') && x.note) { const c = autoCat(x.note, x.type); if (c.cat !== x.cat || c.sub) { x.cat = c.cat; x.sub = c.sub; n++; } } });
      save(); toast(`Перекатегоризировано: ${n}`); break;
    }
    case 'm-import': imp = null; openSheet(importSheet); break;
    case 'imp-reset': imp = null; refreshSheet(); break;
    case 'imp-go': {
      const { items } = impItems(), use = items.filter(i => !(imp.skipDup && i.dup));
      use.forEach((i, k) => S.tx.push({ id: uid() + k, ts: Date.now() + k, type: i.type, date: i.date, amount: i.amount, cat: i.cat, sub: i.sub, acc: 'main', note: i.note, tags: [] }));
      if (use.length) { ui.period = 'month'; ui.anchor = use.map(i => i.date).sort().pop(); ui.cat = ''; ui.sub = ''; }
      save(); imp = null; closeSheet(); ui.screen = 'home'; render(); toast(`Импортировано: ${use.length}`); break;
    }
    case 'm-export': exportCSV(); break;
    case 'm-backup': exportJSON(); break;
    case 'm-restore': $('#restore-file').click(); break;
    case 'm-install': if (installEvt) { installEvt.prompt(); installEvt = null; render(); } break;
    case 'm-demo': if (confirm('Заменить ВСЕ данные демо-примером? Сначала сделай резервную копию, если там что-то важное.')) { loadDemo(); render(); toast('Демо-данные загружены'); } break;
    case 'm-wipe': if (confirm('Стереть ВСЕ операции и настройки? Это не откатить (резервная копия спасёт).')) { S = seedData(); save(); ui.cat = ''; ui.sub = ''; ui.tag = ''; ui.tagView = ''; render(); toast('Всё очищено'); } break;
    case 'debt-pay': { const d = S.debts.find(x => x.id === id); if (!d || !cat(d.sub)) { toast('У долга нет подкатегории — пересохрани его'); break; } openQA({ type: 'expense', cat: cat(d.sub).parent, sub: d.sub }); break; }
    case 'debt-edit': openSheet(debtSheet(id)); break;
    case 'debt-add': openSheet(debtSheet(null)); break;
    case 'debt-hist': openSheet(histSheet(id)); break;
    case 'db-save': {
      const f = sheetStack[sheetStack.length - 1], name = val('#db-name').trim();
      if (!name) { toast('Введи название'); break; }
      const icon = val('#db-icon').trim() || '🏦', restV = Math.max(0, parseAmount(val('#db-rest')) || 0);
      const cur = f.debtId ? S.debts.find(x => x.id === f.debtId) : null;
      if (cur) { cur.name = name; cur.icon = icon; cur.initial = round2(restV + debtPaid(cur.id)); const s = cat(cur.sub); if (s) { s.name = name; s.icon = icon; } }
      else {
        let parent = cat('debts');
        if (!parent) { S.cats.push({ id: 'debts', name: 'Долги и кредиты', hint: '', icon: '🏦', color: '#f97316', parent: null, type: 'expense', acc: '' }); parent = cat('debts'); }
        const did = 'd_' + uid(), sid = 'c_' + uid();
        S.cats.push({ id: sid, name, hint: '', icon, color: mix(parent.color, ((subsOf('debts').length % 5) - 2) * 0.14), parent: 'debts', type: 'expense', acc: '', debtId: did });
        S.debts.push({ id: did, name, icon, initial: restV, sub: sid });
      }
      save(); popSheet(); break;
    }
    case 'db-del': {
      const f = sheetStack[sheetStack.length - 1], d = S.debts.find(x => x.id === f.debtId); if (!d) break;
      if (!confirm(`Удалить долг «${d.name}»? Платежи останутся в операциях как обычные расходы.`)) break;
      S.tx.forEach(x => { if (x.debtId === d.id) delete x.debtId; });
      const s = cat(d.sub); if (s) { delete s.debtId; if (!S.tx.some(x => x.sub === s.id)) S.cats = S.cats.filter(c => c.id !== s.id); }
      S.debts = S.debts.filter(x => x.id !== d.id); save(); popSheet(); break;
    }
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.tagName === 'A') e.preventDefault();
  act(el.dataset.act, el, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]'); if (!el) return;
  const v = el.value;
  switch (el.dataset.change) {
    case 'period': ui.period = v; ui.limit = 60; if (v === 'custom') { const r = rangeInfo(); ui.from = r.from; ui.to = r.to; } render(); break;
    case 'fcat': ui.cat = v; ui.sub = ''; ui.limit = 60; render(); break;
    case 'fsub': ui.sub = v; render(); break;
    case 'ftag': ui.tag = v; ui.limit = 60; render(); break;
    case 'from': ui.from = v; if (ui.to && v > ui.to) ui.to = v; render(); break;
    case 'to': ui.to = v; if (ui.from && v < ui.from) ui.from = v; render(); break;
    case 'qa-date': if (v) { qa.date = v; updateQA(); } break;
    case 'qa-acc': qa.acc = v || null; updateQA(); break;
    case 'ce-color': { const ce = ceCurrent(); ce.color = v; document.querySelectorAll('.sw').forEach(b => b.classList.remove('on')); break; }
    case 'te-color': { const te = teCurrent(); te.color = v; document.querySelectorAll('.sw').forEach(b => b.classList.remove('on')); break; }
    case 'acc-toggle': S.settings.showAccounts = el.checked; save(); render(); break;
    case 'imp-file': { const f = el.files[0]; if (!f) break; f.arrayBuffer().then(buf => { const d = decodeBuf(buf); impSetup(d.text, d.enc, f.name); refreshSheet(); }); break; }
    case 'imp-header': imp.header = el.checked; refreshSheet(); break;
    case 'imp-map': imp.map[el.dataset.k] = +v; refreshSheet(); break;
    case 'imp-sign': imp.sign = v; refreshSheet(); break;
    case 'imp-dup': imp.skipDup = el.checked; refreshSheet(); break;
  }
});
// правила: редактирование полей (без data-change, чтобы не терять фокус при вводе)
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset || !el.dataset.r) return;
  const row = el.closest('[data-rule]'), r = S.rules.find(x => x.id === row.dataset.rule); if (!r) return;
  if (el.dataset.r === 'kw') r.kw = el.value.trim();
  if (el.dataset.r === 'cat') { r.cat = el.value; r.sub = ''; save(); refreshSheet(); return; }
  if (el.dataset.r === 'sub') r.sub = el.value;
  save();
});
document.addEventListener('change', e => { if (e.target.id === 'restore-file' && e.target.files[0]) { restoreFromFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('input', e => { if (e.target.id === 'qa-note' && qa) qa.note = e.target.value; });
document.addEventListener('keydown', e => {
  if (!qa) { if (e.key === 'Escape' && sheetStack.length) closeSheet(); return; }
  if (e.key === 'Escape') { closeQA(); return; }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') { if (e.key === 'Enter' && (e.target.id === 'qa-note' || e.target.id === 'qa-amt')) { e.preventDefault(); e.target.blur(); } return; }
  if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.') qaKey(e.key);
  else if (e.key === 'Backspace') qaKey('del');
  else if (e.key === 'Enter') qaSave(qa.cat, qa.sub);
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (ui.screen === 'more') render(); });

/* ---------- init ---------- */
S = load();
const params = new URLSearchParams(location.search);
if (params.get('demo') === '1' && !S.tx.length) loadDemo();
if (params.get('screen')) ui.screen = params.get('screen');
render();
window.__budget = { get state() { return S; }, loadDemo, render, ui, migrate, seedData, usePhoneKb, openQA, parseAmtInput, formatAmtDisplay };
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW:', e));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
