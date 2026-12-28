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
/* сумма для HTML: копейки мельче и приглушённее, чтобы «30 194,83 ₽» не выглядело громоздко */
const mny = n => { const t = nf.format(n), i = t.indexOf(','); return (i < 0 ? esc(t) : esc(t.slice(0, i)) + `<span class="kop">${esc(t.slice(i))}</span>`) + '\u00a0₽'; };
/* «Пт, 11 декабря» — заглавная только первая буква */
const dayLabel = d => { const t = d.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' }); return t.charAt(0).toUpperCase() + t.slice(1); };
const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace('.', ',') + 'м' : n >= 1000 ? Math.round(n / 1000) + 'к' : String(Math.round(n));
const ruPlural = (n, one, few, many) => { const a = Math.abs(n) % 100, b = a % 10; return a >= 11 && a <= 19 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many; };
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

/* ---------- модель v3: три независимых списка ---------- */
const DIMS = {
  who:    { field: 'whoId',   title: 'На кого', all: 'Все «На кого»',  fb: 'who_me' },
  where:  { field: 'whereId', title: 'Где',     all: 'Все «Где»',      fb: 'where_other' },
  what:   { field: 'whatId',  title: 'На что',  all: 'Все «На что»',   fb: 'what_other' },
  income: { field: 'incId',   title: 'Доходы',  all: 'Все источники',  fb: 'inc_other' },
};
const DIM_ORDER = ['who', 'where', 'what'];
const BK_KEY = 'budget-tracker-backup-pre-v3';
const BK_INT = 'budget-tracker-backup-pre-v3.3';
const BK_PAY = 'budget-tracker-backup-pre-v3.4';
const mkItem = (id, name, icon, color, o) => Object.assign({ id, name, hint: '', icon, color }, o || {});

/* ---------- storage ---------- */
let S;
function seedDims() {
  return {
    who: [
      mkItem('who_me', 'Я', '🧑', '#22c55e', { first: true, locked: true }),
      mkItem('who_wife', 'Жена', '👩', '#ec4899'),
      mkItem('who_artem', 'Артём', '👦', '#f59e0b', { hint: 'Рязань' }),
      mkItem('who_sasha', 'Саша и Маша', '👧', '#eab308', { hint: 'Москва' }),
      mkItem('who_family', 'Родители', '👵', '#14b8a6'),
      mkItem('who_home', 'Дом', '🏠', '#3b82f6'),
      mkItem('who_garage', 'Гараж', '🛠️', '#f97316'),
      mkItem('who_kawa', 'Kawasaki', '🏍️', '#ef4444'),
      mkItem('who_trip', 'Командировка', '🧳', '#6366f1', { last: true }),
    ],
    where: [
      mkItem('where_market', 'Маркетплейс', '🛍️', '#a855f7', { hint: 'Ozon, WB' }),
      mkItem('where_shops', 'Магазины', '🛒', '#22c55e'),
      mkItem('where_cafe', 'Кафе и кофейни', '☕', '#f59e0b'),
      mkItem('where_pharm', 'Аптека', '💊', '#10b981'),
      mkItem('where_world', 'Плати по миру', '🌍', '#06b6d4'),
      mkItem('where_transfer', 'Перевод', '💸', '#ec4899', { hint: 'человеку' }),
      mkItem('where_bills', 'Обязательные платежи', '📅', '#ef4444'),
      mkItem('where_other', 'Прочее', '📦', '#94a3b8', { locked: true }),
    ],
    what: [
      mkItem('what_food', 'Продукты', '🥦', '#22c55e', { defWhere: 'where_shops' }),
      mkItem('what_daily', 'Повседневное', '🧻', '#a855f7', { hint: 'ножи, салфетки', defWhere: 'where_market' }),
      mkItem('what_coffee', 'Кофе', '☕', '#f59e0b', { defWhere: 'where_cafe' }),
      mkItem('what_fast', 'Еда вне дома/шаурма', '🌯', '#f97316', { defWhere: 'where_cafe' }),
      mkItem('what_electronics', 'Электроника', '🔌', '#3b82f6', { defWhere: 'where_market' }),
      mkItem('what_clothes', 'Одежда', '👕', '#ec4899', { defWhere: 'where_market' }),
      mkItem('what_sport', 'Спорт', '🏋️', '#14b8a6', { defWhere: 'where_market' }),
      mkItem('what_meds', 'Лекарства', '💊', '#10b981', { defWhere: 'where_pharm' }),
      mkItem('what_gifts', 'Подарки', '🎁', '#eab308', { defWhere: 'where_shops' }),
      mkItem('what_parts', 'Запчасти и масло', '⚙️', '#ef4444', { defWhere: 'where_market' }),
      mkItem('what_tools', 'Инструмент', '🧰', '#6366f1', { defWhere: 'where_market' }),
      mkItem('what_stationery', 'Канцелярка', '📎', '#84cc16', { defWhere: 'where_shops' }),
      mkItem('what_appliances', 'Бытовая техника', '📺', '#06b6d4', { defWhere: 'where_market' }),
      mkItem('what_mts', 'МТС', '📱', '#ef4444', { defWhere: 'where_bills' }),
      mkItem('what_internet', 'Интернет', '🌐', '#3b82f6', { defWhere: 'where_bills' }),
      mkItem('what_subs', 'Подписки', '📲', '#06b6d4', { defWhere: 'where_world' }),
      mkItem('what_alimony', 'Алименты', '⚖️', '#a855f7', { defWhere: 'where_bills', acc: 'vtb' }),
      mkItem('what_debt', 'Платёж по долгу', '🏦', '#f97316', { hint: 'Ozon, Сплит', defWhere: 'where_bills', debt: true, locked: true }),
      mkItem('what_other', 'Прочее', '📦', '#94a3b8', { locked: true }),
    ],
    income: [
      mkItem('inc_salary', 'Зарплата ВТБ', '💼', '#22c55e', { acc: 'vtb' }),
      mkItem('inc_other', 'Прочий доход', '💰', '#eab308', { locked: true }),
      mkItem('inc_interest', 'Проценты', '📈', '#34d399', { acc: 'yandex' }),
    ],
  };
}
function seedRules() {
  const R = (kw, whereId, whatId, incId) => ({ id: uid() + kw.length + Math.random().toString(36).slice(2, 4), kw, whereId: whereId || '', whatId: whatId || '', incId: incId || '' });
  return [
    R('ozon', 'where_market'), R('wildberries', 'where_market'), R('вайлдберриз', 'where_market'), R('яндекс маркет', 'where_market'),
    ...['пятерочка', 'пятёрочка', 'магнит', 'перекресток', 'вкусвилл', 'ашан'].map(k => R(k, 'where_shops', 'what_food')),
    R('coffee', 'where_cafe', 'what_coffee'), R('кофе', 'where_cafe', 'what_coffee'),
    ...['шаурма', 'kfc', 'burger', 'макдоналдс'].map(k => R(k, 'where_cafe', 'what_fast')),
    R('аптек', 'where_pharm', 'what_meds'),
    R('мтс', 'where_bills', 'what_mts'), R('mts', 'where_bills', 'what_mts'), R('алимент', 'where_bills', 'what_alimony'),
    R('grok', 'where_world', 'what_subs'), R('fk moto', 'where_world'), R('fc moto', 'where_world'), R('фк мото', 'where_world'),
    R('зарплата', '', '', 'inc_salary'),
  ];
}
function seedData() {
  return {
    version: 3,
    dims: seedDims(),
    accounts: [
      { id: 'main', name: 'Общий', icon: '👛', initial: 0, note: '' },
      { id: 'vtb', name: 'ВТБ', icon: '🏦', initial: 0, note: 'зарплатная карта' },
      { id: 'yandex', name: 'Яндекс', icon: '🟡', initial: 0, note: 'накопительный, % каждый день' },
      { id: 'cash', name: 'Наличные', icon: '💵', initial: 0, note: '' },
    ],
    debts: [
      { id: 'd_ozon', name: 'Ozon', icon: '📦', initial: 0 },
      { id: 'd_split', name: 'Сплит', icon: '💳', initial: 0 },
    ],
    tx: [],
    rules: seedRules(),
    budgets: {},
    settings: { showAccounts: false, amountInput: 'phone' },
  };
}

/* добавить пункт в список: перед закреплённым «последним» (Командировка) */
function insertItem(dims, d, it) {
  const arr = dims[d], li = arr.findIndex(x => x.last);
  if (li >= 0) arr.splice(li, 0, it); else arr.push(it);
  return it;
}

/* ---------- миграция v1/v2 → v3 ---------- */
const LEGACY_WHO = { wife: 'who_wife', family: 'who_family', office: 'who_trip' };

function patchFcMoto(d) {
  if (!d) return d;
  d.rules = Array.isArray(d.rules) ? d.rules : [];
  const norm = s => String(s || '').toLowerCase().trim();
  const fk = d.rules.find(r => norm(r.kw) === 'fk moto');
  if (fk && fk.whatId === 'what_subs') fk.whatId = '';
  ['fc moto', 'фк мото'].forEach(kw => {
    if (!d.rules.some(r => norm(r.kw) === kw)) d.rules.push({ id: uid() + kw.length, kw, whereId: 'where_world', whatId: '', incId: '' });
  });
  const w = ((d.dims || {}).what || []).find(x => x.id === 'what_subs');
  if (w && w.hint === 'FK Мото, Grok') w.hint = '';
  return d;
}
function migrate(d) {
  if (!d || !Array.isArray(d.tx)) return seedData();
  if (Number(d.version) >= 3 && d.dims) return normalizeV3(d);
  if (!Array.isArray(d.cats)) return seedData();
  return fromLegacy(d);
}
function normalizeV3(d) {
  const base = seedData();
  d.dims = d.dims || {};
  ['who', 'where', 'what', 'income'].forEach(k => { if (!Array.isArray(d.dims[k])) d.dims[k] = base.dims[k]; });
  // обязательные пункты не должны пропасть
  [['who', 'who_me', 0], ['where', 'where_other'], ['what', 'what_other'], ['what', 'what_debt'], ['income', 'inc_other']].forEach(([k, id, pos]) => {
    if (!d.dims[k].some(x => x.id === id)) { const s = Object.assign({}, base.dims[k].find(x => x.id === id)); if (pos === 0) d.dims[k].unshift(s); else d.dims[k].push(s); }
  });
  d.accounts = Array.isArray(d.accounts) && d.accounts.length ? d.accounts : base.accounts;
  if (!d.accounts.find(a => a.id === 'main')) d.accounts.unshift(base.accounts[0]);
  d.debts = d.debts || []; d.rules = d.rules || []; d.budgets = d.budgets || {};
  d.settings = Object.assign({ showAccounts: false, amountInput: 'phone' }, d.settings || {});
  delete d.cats; delete d.tags;
  d.version = 3;
  normalizeHidden(d);
  seedInterest(d);
  normalizePaySource(d);
  return patchFcMoto(d);
}
/* v3.4: у каждой траты есть источник оплаты. Старые → «general». Заметки «Сплит» НЕ конвертируем (чтобы не задвоить долг). */
const needPaySource = d => Array.isArray(d && d.tx) && d.tx.some(x => x && x.type === 'expense' && !['general', 'split', 'ozon'].includes(x.paySource));
function normalizePaySource(d) {
  (d.tx || []).forEach(x => { if (x && x.type === 'expense' && !['general', 'split', 'ozon'].includes(x.paySource)) x.paySource = 'general'; });
  return d;
}
/* v3.3: источник дохода «Проценты» для сверки остатка. Идемпотентно, ничего не удаляет и не переносит. */
function seedInterest(d) {
  if (!d || !d.dims || !Array.isArray(d.dims.income)) return d;
  const inc = d.dims.income;
  if (d.interestAlias && !inc.some(x => x && x.id === d.interestAlias)) delete d.interestAlias;
  if (inc.some(x => x && x.id === 'inc_interest')) return d;
  const same = inc.find(x => x && stripEmoji(x.name).toLowerCase() === 'проценты');
  if (same) { same.id = same.id || 'inc_interest'; d.interestAlias = same.id; return d; }
  const it = mkItem('inc_interest', 'Проценты', '📈', '#34d399', { acc: 'yandex' });
  const oi = inc.findIndex(x => x && x.id === 'inc_other');
  if (oi >= 0) inc.splice(oi, 0, it); else inc.push(it);
  return d;
}
/* v3.1: флаг hidden у пунктов списков. Только нормализация, операции не трогаем. */
function normalizeHidden(d) {
  ['who', 'where', 'what', 'income'].forEach(k => (d.dims[k] || []).forEach(x => {
    if (x && typeof x === 'object') { if (x.hidden === true) x.hidden = true; else delete x.hidden; }
  }));
  const who = d.dims.who || [];
  if (who.length && who.every(x => x.hidden)) { const me = who.find(x => x.id === 'who_me') || who[0]; delete me.hidden; }
}
function fromLegacy(d) {
  const out = seedData();
  out.settings = Object.assign(out.settings, d.settings || {});
  if (Array.isArray(d.accounts) && d.accounts.length) out.accounts = d.accounts;
  if (!out.accounts.find(a => a.id === 'main')) out.accounts.unshift({ id: 'main', name: 'Общий', icon: '👛', initial: 0, note: '' });
  out.debts = (d.debts || []).map(x => ({ id: x.id, name: x.name, icon: x.icon || '🏦', initial: Number(x.initial) || 0 }));
  const oc = id => d.cats.find(c => c.id === id);
  // доходы: берём старые категории доходов как есть
  const incs = d.cats.filter(c => c.type === 'income' && !c.parent);
  if (incs.length) {
    out.dims.income = incs.map(c => mkItem(c.id, c.name, c.icon, c.color, { hint: c.hint || '', acc: c.acc || '' }));
    if (!out.dims.income.some(x => x.id === 'inc_other')) out.dims.income.push(Object.assign({}, seedDims().income[1]));
  }
  // цели (tags) → «На кого»
  const tagWho = {};
  (d.tags || []).forEach(t => {
    const id = 'who_' + String(t.id).replace(/^tag_/, '');
    tagWho[t.id] = id;
    if (!out.dims.who.some(x => x.id === id)) insertItem(out.dims, 'who', mkItem(id, t.name, t.icon || '🏷️', t.color || '#94a3b8', { hint: t.hint || '' }));
  });
  const ensure = (dim, name, icon, color) => {
    const f = out.dims[dim].find(x => x.name.toLowerCase() === String(name).toLowerCase());
    if (f) return f.id;
    return insertItem(out.dims, dim, mkItem(dim + '_' + uid(), name, icon || '🏷️', color || '#94a3b8')).id;
  };
  const keyOf = c => {
    if (!c) return null;
    const byName = { 'маркетплейс': 'market', 'магазины': 'shops', 'жена': 'wife', 'дети': 'kids', 'семья': 'family', 'офис': 'office', 'обязательные платежи': 'bills', 'долги и кредиты': 'debts', 'прочее': 'other' };
    if (['market', 'shops', 'wife', 'kids', 'family', 'office', 'bills', 'world', 'debts', 'other'].includes(c.id)) return c.id;
    const n = c.name.toLowerCase();
    return byName[n] || (n.startsWith('плати по миру') ? 'world' : null);
  };
  const W = k => 'where_' + k, T = k => 'what_' + k;
  const tbl = (m, s, os, dflt) => m[s] || (os ? ensure('what', os.name, os.icon, os.color) : dflt);
  // старая категория+подкатегория → {where, what, who?}
  const mapCat = (c, s) => {
    const top = keyOf(c), sn = s ? s.name.toLowerCase().trim() : '';
    switch (top) {
      case 'market': return { where: W('market'), what: tbl({ 'повседневное': T('daily'), 'электроника': T('electronics'), 'одежда': T('clothes'), 'спорт': T('sport') }, sn, s, T('other')) };
      case 'shops':
        if (sn === 'кофе') return { where: W('cafe'), what: T('coffee') };
        if (sn.startsWith('шаурма')) return { where: W('cafe'), what: T('fast') };
        if (sn === 'продукты') return { where: W('shops'), what: T('food') };
        return { where: W('shops'), what: s ? ensure('what', s.name, s.icon, s.color) : T('other') };
      case 'wife': case 'family': case 'kids': {
        const who = top === 'wife' ? 'who_wife' : top === 'family' ? 'who_family' : (sn === 'артём' ? 'who_artem' : 'who_sasha');
        let w;
        if (sn === 'аптека') w = { where: W('pharm'), what: T('meds') };
        else if (sn === 'продукты') w = { where: W('shops'), what: T('food') };
        else if (sn === 'подарки') w = { where: W('shops'), what: T('gifts') };
        else if (top === 'family') w = { where: W('other'), what: T('other') };
        else w = { where: W('transfer'), what: T('other') };
        w.who = who; return w;
      }
      case 'office':
        if (sn === 'канцелярка') return { where: W('shops'), what: T('stationery'), who: 'who_trip' };
        if (sn.startsWith('бытовые')) return { where: W('shops'), what: T('appliances'), who: 'who_trip' };
        if (sn.startsWith('еда')) return { where: W('cafe'), what: T('fast'), who: 'who_trip' };
        return { where: W('other'), what: T('other'), who: 'who_trip' };
      case 'bills': return { where: W('bills'), what: tbl({ 'мтс': T('mts'), 'интернет': T('internet'), 'алименты': T('alimony') }, sn, s, T('other')) };
      case 'world': return { where: W('world'), what: sn === 'grok' ? T('subs') : (sn === 'fk мото' || sn === 'fc moto' || sn === 'фк мото') ? T('parts') : tbl({}, sn, s, T('other')) };
      case 'debts': return { where: W('bills'), what: T('debt'), who: sn === 'kawasaki' ? 'who_kawa' : sn === 'гараж' ? 'who_garage' : null };
      case 'other': return { where: W('other'), what: T('other') };
      default: // свои категории: категория → «Где», подкатегория → «На что»
        return { where: c ? ensure('where', c.name, c.icon, c.color) : W('other'), what: s ? ensure('what', s.name, s.icon, s.color) : T('other') };
    }
  };
  d.tx.forEach(x => {
    const nx = { id: x.id, ts: x.ts, type: x.type, date: x.date, amount: x.amount, acc: x.acc || 'main', note: x.note || '' };
    if (x.to) nx.to = x.to;
    if (x.type === 'income') {
      nx.incId = out.dims.income.some(i => i.id === x.cat) ? x.cat : 'inc_other';
    } else if (x.type === 'expense') {
      const c = oc(x.cat), s = x.sub ? oc(x.sub) : null;
      const m = mapCat(c, s);
      let who = null;
      const tags = Array.isArray(x.tags) ? x.tags : (x.tag ? [x.tag] : []);
      for (const t of tags) if (tagWho[t]) { who = tagWho[t]; break; }
      if (!who) who = m.who || LEGACY_WHO[keyOf(c)] || null;
      if (!who && keyOf(c) === 'kids') who = 'who_sasha';
      nx.whoId = who || 'who_me'; nx.whereId = m.where; nx.whatId = m.what;
      if (x.debtId) { nx.debtId = x.debtId; nx.whatId = T('debt'); nx.whereId = W('bills'); }
    }
    out.tx.push(nx);
  });
  // правила автокатегорий
  out.rules = [];
  (d.rules || []).forEach(r => {
    const c = oc(r.cat), s = r.sub ? oc(r.sub) : null; if (!c || !r.kw) return;
    const id = r.id || uid();
    if (c.type === 'income') out.rules.push({ id, kw: r.kw, whereId: '', whatId: '', incId: out.dims.income.some(i => i.id === c.id) ? c.id : 'inc_other' });
    else { const m = mapCat(c, s); out.rules.push({ id, kw: r.kw, whereId: m.where, whatId: m.what, incId: '' }); }
  });
  if (!out.rules.length) out.rules = seedRules();
  // лимиты
  const bmap = { market: 'where:where_market', shops: 'where:where_shops', bills: 'where:where_bills', world: 'where:where_world', other: 'where:where_other', wife: 'who:who_wife', family: 'who:who_family', office: 'who:who_trip', debts: 'what:what_debt' };
  Object.entries(d.budgets || {}).forEach(([k, v]) => { const c = oc(k), key = c && bmap[keyOf(c)]; if (key && Number(v) > 0) out.budgets[key] = Number(v); });
  out.migratedFrom = Number(d.version) || 1;
  normalizeHidden(out);
  seedInterest(out);
  normalizePaySource(out);
  return patchFcMoto(out);
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (raw) {
    try {
      const d = JSON.parse(raw);
      const old = !(Number(d.version) >= 3 && d.dims);
      if (old) {
        try { if (!localStorage.getItem(BK_KEY)) localStorage.setItem(BK_KEY, raw); } catch (e) { console.warn('backup failed', e); }
      }
      const needInt = !old && d.dims && Array.isArray(d.dims.income) && !d.dims.income.some(x => x && (x.id === 'inc_interest' || stripEmoji(x.name).toLowerCase() === 'проценты'));
      if (needInt) { try { if (!localStorage.getItem(BK_INT)) localStorage.setItem(BK_INT, raw); } catch (e) { console.warn('backup failed', e); } }
      if (!old && needPaySource(d)) { try { if (!localStorage.getItem(BK_PAY)) localStorage.setItem(BK_PAY, raw); } catch (e) { console.warn('backup failed', e); } }
      const s = migrate(d);
      try { const next = JSON.stringify(s); if (old || next !== raw) localStorage.setItem(KEY, next); } catch (e) { console.warn(e); }
      return s;
    } catch (e) { console.warn('load failed', e); try { localStorage.setItem('budget-tracker-corrupt-copy', raw); } catch (e2) {} }
  }
  const s = seedData();
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  return s;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Не удалось сохранить: ' + e.message); }
}

/* ---------- model helpers ---------- */
const F = d => DIMS[d].field;
const item = (d, id) => id ? S.dims[d].find(x => x.id === id) : undefined;
const UNK = { name: 'Без метки', icon: '❔', color: '#64748b', hint: '' };
/* v3.2: если название начинается или заканчивается эмодзи («Долг🪙», «🪙Наличка🪙»), показываем его один раз — как иконку */
const EMO_ONE = '(?:\\p{Extended_Pictographic}(?:\\uFE0F|\\u200D\\p{Extended_Pictographic}|\\p{Emoji_Modifier})*|[#*0-9]\\uFE0F\\u20E3)';
const RE_LEAD = new RegExp('^' + EMO_ONE, 'u'), RE_TRAIL = new RegExp(EMO_ONE + '$', 'u');
function nameParts(n) {
  const raw = String((n && n.name) || '').trim();
  let s = raw, lead = '', trail = '';
  const m1 = s.match(RE_LEAD); if (m1) { lead = m1[0]; s = s.slice(lead.length).trim(); }
  const m2 = s.match(RE_TRAIL); if (m2) { trail = m2[0]; s = s.slice(0, s.length - trail.length).trim(); }
  if (!s) return { name: raw, icon: (n && n.icon) || '' };
  return { name: s, icon: lead || trail || (n && n.icon) || '' };
}
const dName = n => nameParts(n).name;
const dIcon = n => nameParts(n).icon;
/* v3.1: скрытые кнопки — не показываются в быстром вводе, история остаётся в отчётах */
const visItems = (d, keep) => S.dims[d].filter(x => !x.hidden || x.id === keep);
const itemTxCount = (d, id) => S.tx.filter(x => x[F(d)] === id).length;
function firstVisibleWho() {
  const me = item('who', 'who_me');
  if (me && !me.hidden) return me.id;
  const v = S.dims.who.find(x => !x.hidden);
  return v ? v.id : (me ? me.id : (S.dims.who[0] || {}).id);
}
const LP_DIMS = ['who', 'where', 'what', 'income'];
const lpCount = d => S.dims[d].filter(x => x.hidden).length;
const nodeFor = (d, id) => (id && id !== '_none' && item(d, id)) || UNK;
const account = id => S.accounts.find(a => a.id === id) || S.accounts[0];
const debtPaid = id => round2(S.tx.filter(x => x.debtId === id).reduce((s, x) => s + x.amount, 0));
/* v3.4: источник оплаты траты — «Общая» карта или кредитка (Сплит / Озон). Покупка в кредит — это трата (в аналитике),
   но не уменьшает свои деньги, а увеличивает долг. Всё считается на лету из операций — правка/удаление не дают дрейфа. */
const PAY_SRC = { general: 'Общая', split: 'Сплит', ozon: 'Озон' };
const SRC_RE = { split: /сплит|split/i, ozon: /ozon|озон/i };
function srcDebt(src) {
  if (!SRC_RE[src]) return null;
  return S.debts.find(d => d.id === 'd_' + src) || S.debts.find(d => SRC_RE[src].test(d.name || '')) || null;
}
function ensureSrcDebt(src) {
  let d = srcDebt(src);
  if (!d && SRC_RE[src]) { d = { id: 'd_' + src, name: src === 'split' ? 'Сплит' : 'Ozon', icon: src === 'split' ? '💳' : '📦', initial: 0 }; S.debts.push(d); }
  return d;
}
const isCredit = x => !!(x && x.type === 'expense' && SRC_RE[x.paySource] && !isDebtTx(x));
const srcOfDebt = id => Object.keys(SRC_RE).find(k => { const d = srcDebt(k); return d && d.id === id; }) || null;
const debtCharged = id => { const k = srcOfDebt(id); return k ? round2(S.tx.filter(x => isCredit(x) && x.paySource === k).reduce((t, x) => t + x.amount, 0)) : 0; };
const debtRest = d => round2((Number(d.initial) || 0) + debtCharged(d.id) - debtPaid(d.id));
const cmpTx = (a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0);
const lbl = n => n.name + (n.hint ? ` (${n.hint})` : '');
function dimSum(d, id, from, to) {
  return round2(S.tx.reduce((s, x) => (x.type === 'expense' && x[F(d)] === id && (!from || (x.date >= from && x.date <= to))) ? s + x.amount : s, 0));
}
/* «Где» по умолчанию для «На что»: последнее использованное → заданное в пункте → «Прочее» */
function defaultWhere(whatId) {
  let best = null;
  for (const x of S.tx) if (x.type === 'expense' && x.whatId === whatId && x.whereId && item('where', x.whereId) && (!best || cmpTx(x, best) < 0)) best = x;
  if (best && !item('where', best.whereId).hidden) return best.whereId;
  const w = item('what', whatId);
  if (w && w.defWhere && item('where', w.defWhere) && !item('where', w.defWhere).hidden) return w.defWhere;
  return item('where', 'where_other') ? 'where_other' : (S.dims.where[0] || {}).id;
}

const ui = { screen: 'home', period: 'month', anchor: iso(new Date()), from: '', to: '', f: { who: '', where: '', what: '' }, order: ['who', 'where', 'what'], whoView: '', listTab: 'who', limit: 60, repOpen: {} };
const donutDim = () => ui.order.find(d => !ui.f[d]) || ui.order[ui.order.length - 1];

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
function accBalance(id) {
  const a = account(id);
  let b = Number(a.initial) || 0;
  S.tx.forEach(x => {
    if (x.type === 'income' && x.acc === id) b += x.amount;
    else if (x.type === 'expense' && x.acc === id && !isCredit(x)) b -= x.amount;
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

/* ---------- aggregation / filters ---------- */
function agg(from, to) {
  const r = { inc: 0, exp: 0 };
  S.tx.forEach(x => {
    if (x.date < from || x.date > to) return;
    if (x.type === 'income') r.inc += x.amount; else if (x.type === 'expense') r.exp += x.amount;
  });
  return r;
}
const anyF = () => DIM_ORDER.some(d => ui.f[d]);
function matchF(x) {
  if (!anyF()) return true;
  if (x.type !== 'expense') return false;
  return DIM_ORDER.every(d => !ui.f[d] || x[F(d)] === ui.f[d]);
}
function buildTree(from, to, order, pred) {
  const root = { v: 0, ch: new Map() };
  S.tx.forEach(x => {
    if (x.type !== 'expense' || x.date < from || x.date > to || (pred && !pred(x))) return;
    root.v += x.amount; let n = root;
    for (const d of order) {
      const id = x[F(d)] || '_none'; let c = n.ch.get(id);
      if (!c) { c = { v: 0, ch: new Map() }; n.ch.set(id, c); }
      c.v += x.amount; n = c;
    }
  });
  return root;
}
const dl = (c, p) => { const d = round2(c - p); if (!p && !c) return '<span class="dl muted">—</span>'; if (!p) return '<span class="dl neg">новое</span>'; const pc = Math.round(d / p * 100); return `<span class="dl ${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '▲' : d < 0 ? '▼' : ''} ${d > 0 ? '+' : ''}${pc}%</span>`; };
function treeRows(cn, pn, order, depth, path, showPrev) {
  const ids = new Set([...(cn ? cn.ch.keys() : []), ...(pn ? pn.ch.keys() : [])]);
  const base = cn ? cn.v : 0;
  const rows = [...ids].map(id => ({ id, c: cn && cn.ch.get(id), p: pn && pn.ch.get(id) })).sort((a, b) => ((b.c && b.c.v) || 0) - ((a.c && a.c.v) || 0) || ((b.p && b.p.v) || 0) - ((a.p && a.p.v) || 0));
  const d = order[depth];
  return rows.map(r => {
    const node = nodeFor(d, r.id), key = path + '/' + r.id, can = depth < order.length - 1;
    const open = can && ui.repOpen[key];
    const cv = r.c ? r.c.v : 0, pv = r.p ? r.p.v : 0, share = base ? cv / base * 100 : 0;
    let h = `<button class="cmp lv${depth}" ${can ? `data-act="rtoggle" data-id="${esc(key)}"` : ''} style="padding-left:${depth * 12}px"><span class="chev">${can ? (open ? '▾' : '▸') : ''}</span>${dot(node)}<span class="sp"><b>${esc(dName(node))}</b> <small>${Math.round(share)}%</small><div class="bar"><i style="width:${share}%;background:${validColor(node.color)}"></i></div></span><span style="text-align:right"><b>${mny(cv)}</b>${showPrev ? `<br><small>было ${mny(pv)}</small> ${dl(cv, pv)}` : ''}</span></button>`;
    if (open) h += treeRows(r.c, r.p, order, depth + 1, key, showPrev);
    return h;
  }).join('');
}
const orderTabs = () => `<div class="tabs sm" role="tablist">${DIM_ORDER.map(d => `<button class="${ui.order[0] === d ? 'on' : ''}" data-act="dim-top" data-d="${d}">${DIMS[d].title}</button>`).join('')}</div>`;
const orderLine = () => `<div class="hint ord">${ui.order.map(d => DIMS[d].title).join(' → ')}</div>`;

/* ---------- screens ---------- */
function render() {
  const y = window.scrollY;
  const fns = { home: renderHome, reports: renderReports, who: renderWho, debts: renderDebts, more: renderMore };
  if (!fns[ui.screen]) ui.screen = 'home';
  $('#main').innerHTML = fns[ui.screen]();
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.s === ui.screen));
  window.scrollTo(0, y);
}
const hero = (title, sub = '', arrows = '') => `<section class="hero"><div class="hero-bar">${arrows ? arrows.l : '<span style="width:46px"></span>'}<div class="hero-title">${title}</div>${arrows ? arrows.r : '<span style="width:46px"></span>'}</div>${sub}</section>`;
const dot = (n) => `<span class="dot" style="background:${tint(n.color)}">${esc(dIcon(n))}</span>`;

function groupData(list, d) {
  const m = new Map();
  list.forEach(x => { if (x.type !== 'expense') return; const k = x[F(d)] || '_none'; m.set(k, (m.get(k) || 0) + x.amount); });
  return [...m].map(([id, v]) => ({ id, v: round2(v), node: nodeFor(d, id) })).sort((a, b) => b.v - a.v);
}
function donutSvg(data, total) {
  const R = 78, C = 2 * Math.PI * R;
  if (!total) return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="${R}" fill="none" stroke="#25302a" stroke-width="26"/></svg>`;
  let off = 0;
  const arcs = data.map(d => {
    const len = d.v / total * C, gap = data.length > 1 ? Math.min(2.5, len * 0.3) : 0;
    const s = `<circle class="slice" data-act="slice" data-id="${esc(d.id)}" cx="100" cy="100" r="${R}" fill="none" stroke="${validColor(d.node.color)}" stroke-width="26" stroke-dasharray="${Math.max(len - gap, 0.1)} ${C - len + gap}" stroke-dashoffset="${-off}" transform="rotate(-90 100 100)"/>`;
    off += len; return s;
  }).join('');
  return `<svg viewBox="0 0 200 200">${arcs}</svg>`;
}
const periodsOpt = () => [['month', 'Месяц'], ['week', 'Неделя'], ['year', 'Год'], ['all', 'Всё время'], ['custom', 'Свой период']];
function periodFilters(ri, extra = '') {
  return `<div class="filters">
    <select data-change="period" aria-label="Период">${periodsOpt().map(p => `<option value="${p[0]}" ${ui.period === p[0] ? 'selected' : ''}>${p[1]}</option>`).join('')}</select>
    ${extra}
    ${ui.period === 'custom' ? `<input type="date" data-change="from" value="${ri.from}" aria-label="С"><input type="date" data-change="to" value="${ri.to}" aria-label="По">` : ''}
  </div>`;
}
function periodArrows() {
  const nav = ['month', 'week', 'year'].includes(ui.period);
  return { l: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="-1" aria-label="Назад">‹</button>`, r: `<button class="ib ${nav ? '' : 'hid'}" data-act="shift" data-d="1" aria-label="Вперёд">›</button>` };
}

function renderHome() {
  DIM_ORDER.forEach(d => { if (ui.f[d] && !item(d, ui.f[d])) ui.f[d] = ''; });
  const ri = rangeInfo();
  const inRange = S.tx.filter(x => x.date >= ri.from && x.date <= ri.to);
  let inc = 0, exp = 0, cred = 0;
  inRange.forEach(x => { if (x.type === 'income') inc += x.amount; else if (x.type === 'expense') { exp += x.amount; if (isCredit(x)) cred += x.amount; } });
  cred = round2(cred);
  const list = inRange.filter(matchF).sort(cmpTx);
  const dd = donutDim(), data = groupData(list, dd), total = round2(data.reduce((s, d) => s + d.v, 0));
  const arrows = periodArrows();
  const bal = round2(inc - (exp - cred));
  const sum = `<div class="hero-sum"><div class="hs-main"><small>Баланс периода</small><b>${bal < 0 ? '−' : ''}${mny(Math.abs(bal))}</b></div>
    <div class="hs-row"><div><small>Доходы</small><b class="pos">${inc ? '+' : ''}${mny(inc)}</b></div><div><small>Расходы</small><b class="neg">${exp ? '−' : ''}${mny(exp)}</b>${cred ? `<small class="cred-note">в т.ч. в кредит ${mny(cred)}</small>` : ''}</div></div></div>`;
  const sel = DIM_ORDER.map(d => `<select data-change="fdim" data-d="${d}" class="${ui.f[d] ? 'on' : ''}" aria-label="${DIMS[d].title}"><option value="">${DIMS[d].all}</option>${S.dims[d].map(c => `<option value="${c.id}" ${ui.f[d] === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('')}</select>`).join('');
  const filters = periodFilters(ri, sel);

  const path = ui.order.filter(d => ui.f[d]);
  const crumb = path.length ? `<button class="crumb" data-act="drill-up">‹ ${path.map(d => { const n = nodeFor(d, ui.f[d]); return esc(dIcon(n) + ' ' + dName(n)); }).join(' › ')}</button>` : '';
  const lastSet = path.length ? nodeFor(path[path.length - 1], ui.f[path[path.length - 1]]) : null;
  const center = `<div class="donut-c">${lastSet ? `<span class="ic">${esc(dIcon(lastSet))}</span>` : ''}<small>${esc(lastSet ? dName(lastSet) : 'Расходы')}</small><b>${total ? mny(total) : '0\u00a0₽'}</b></div>`;
  const budgetOn = ui.period === 'month';
  const legend = data.map(d => {
    const pct = total ? Math.round(d.v / total * 1000) / 10 : 0;
    const lim = budgetOn && !path.length ? Number(S.budgets[dd + ':' + d.id]) || 0 : 0;
    const bar = lim ? `<div class="bar"><i class="${d.v > lim ? 'over' : d.v > lim * .8 ? 'warn' : ''}" style="width:${Math.min(100, d.v / lim * 100)}%"></i></div>` : '';
    return `<button class="lg" data-act="slice" data-id="${esc(d.id)}">${dot(d.node)}<span class="nm"><b>${esc(dName(d.node))}</b><small>${String(pct).replace('.', ',')}%${d.node.hint ? ' · ' + esc(d.node.hint) : ''}${lim ? ` · лимит ${mny(lim)}` : ''}</small>${bar}</span><span class="am">${mny(d.v)}</span></button>`;
  }).join('');
  const debtSum = round2(list.filter(x => x.type === 'expense' && isDebtTx(x)).reduce((t, x) => t + x.amount, 0));
  const debtNote = debtSum > 0 && total > 0 ? `<div class="debt-note"><span>🏦 Платежи по долгам <b>${mny(debtSum)}</b></span><span>Остальные траты <b>${mny(round2(total - debtSum))}</b></span></div>` : '';
  const nextD = ui.order.find(d => !ui.f[d] && d !== dd);
  const donutCard = `<section class="card">
    <div class="row dim-row"><small class="sp">Показать по</small>${orderTabs().replace('class="tabs sm"', 'class="tabs sm inl"')}</div>
    ${crumb}
    <div class="donut-wrap${total ? '' : ' is-empty'}">${donutSvg(data, total)}${center}</div>
    ${total ? `<div class="hint ctr">Разрез: <b>${DIMS[dd].title}</b>${nextD ? ` · тап по сектору → «${DIMS[nextD].title}»` : ''}</div>${debtNote}<div class="legend">${legend}</div>` : (S.tx.length ? `<div class="empty-hero"><span class="ei">📭</span><b>Нет трат за этот период</b><small>Смени период или фильтры выше</small></div>` : `<div class="empty-hero"><span class="ei">✨</span><b>Пока ни одной траты</b><small>Нажми зелёный «+» внизу — сумма, «на&nbsp;что» — и&nbsp;готово</small></div>`)}
  </section>`;

  const accs = S.settings.showAccounts ? `<div class="accs">${S.accounts.map(a => { const b = accBalance(a.id); return `<button type="button" data-act="rec-open" data-id="${esc(a.id)}" title="Сверить остаток"><small>${esc(a.icon)} ${esc(a.name)}</small><b class="${b < 0 ? 'neg' : ''}">${mny(b)}</b></button>`; }).join('')}</div>` : '';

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
      const nm = x.date === todayS ? 'Сегодня' : x.date === yest ? 'Вчера' : dayLabel(d);
      const dt = dayTotals[x.date] || 0;
      html += `<div class="day"><span>${esc(nm)}</span><span>${dt ? (dt > 0 ? '+' : '−') + mny(Math.abs(dt)) : ''}</span></div><div class="txs">`;
    }
    html += txRow(x);
  });
  if (shown.length) html += '</div>';
  const more = list.length > shown.length ? `<div class="pad"><button class="btn block" data-act="more-tx">Показать ещё (${list.length - shown.length})</button></div>` : '';
  const listHead = `<div class="pad" style="padding-bottom:0"><h3 style="margin:8px 4px 0;font-size:17px">Операции <small>${list.length}</small></h3></div>`;
  return hero(esc(ri.label), sum, arrows) + accs + filters + whoStrip(ri) + donutCard + listHead + (html || (S.tx.length ? '<div class="empty">Пока пусто</div>' : '')) + more;
}

/* полоса «На кого» — только если донат сейчас режет не по «На кого» */
function whoStrip(ri) {
  if (ui.order[0] === 'who' && !ui.f.who) return '';
  const rows = S.dims.who.map(t => ({ t, v: dimSum('who', t.id, ri.from, ri.to) })).filter(r => r.v > 0).sort((a, b) => b.v - a.v);
  if (!rows.length) return '';
  return `<section class="card goals-card">
    <div class="row"><h3 class="sp" style="margin:0">На кого</h3><small>${esc(ri.label)}</small><button class="btn sm" data-act="nav" data-s="who">Все ›</button></div>
    <div class="goals-strip">${rows.map(r => `<button class="gpill ${ui.f.who === r.t.id ? 'on' : ''}" data-act="pill-who" data-id="${r.t.id}" style="border-color:${validColor(r.t.color)}"><span>${esc(dIcon(r.t))}</span><span class="gn">${esc(dName(r.t))}</span><b>${mny(r.v)}</b></button>`).join('')}</div>
  </section>`;
}
const isDebtTx = x => { const w = item('what', x.whatId); return !!(x.debtId || (w && w.debt)); };
const chip = (d, id) => { const n = item(d, id); return n ? `<span class="gchip" style="background:${tint(n.color)};color:${validColor(n.color)}">${esc(dIcon(n))} ${esc(dName(n))}</span>` : ''; };
function txRow(x) {
  if (x.type === 'transfer') {
    return `<button class="tx" data-act="edit" data-id="${x.id}"><span class="dot" style="background:#6aa9ff2e">🔁</span><span class="nm"><b>Между счетами</b><small>${esc(account(x.acc).name)} → ${esc(account(x.to).name)}${x.note ? ' · ' + esc(x.note) : ''}</small></span><span class="am" style="color:var(--blue)">${mny(x.amount)}</span></button>`;
  }
  if (x.type === 'income') {
    const n = nodeFor('income', x.incId), sub = [x.note, S.settings.showAccounts ? account(x.acc).name : ''].filter(Boolean).join(' · ');
    return `<button class="tx" data-act="edit" data-id="${x.id}">${dot(n)}<span class="nm"><b>${esc(dName(n))}</b><small>${esc(sub)}</small></span><span class="am pos">+${mny(x.amount)}</span></button>`;
  }
  const what = nodeFor('what', x.whatId), where = item('where', x.whereId);
  const sub = [where ? where.name : '', x.note, S.settings.showAccounts ? account(x.acc).name : ''].filter(Boolean).join(' · ');
  return `<button class="tx" data-act="edit" data-id="${x.id}">${dot(what)}<span class="nm"><b>${esc(dName(what))}</b>${chip('who', x.whoId)}${isDebtTx(x) ? '<span class="dchip">🏦 долг</span>' : ''}${isCredit(x) ? `<span class="srcchip ${x.paySource}">💳 ${PAY_SRC[x.paySource]}</span>` : ''}<small>${esc(sub)}</small></span><span class="am">−${mny(x.amount)}</span></button>`;
}

/* ---- reports ---- */
function renderReports() {
  const a = pdate(ui.anchor), y = a.getFullYear(), m = a.getMonth();
  const mr = (yy, mm) => { const d = new Date(yy, mm, 1); return [iso(d), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; };
  const mf = (yy, mm) => agg(...mr(yy, mm));
  const cur = mf(y, m), prev = mf(y, m - 1);
  const arrows = { l: `<button class="ib" data-act="rshift" data-d="-1">‹</button>`, r: `<button class="ib" data-act="rshift" data-d="1">›</button>` };
  const dd = round2(cur.exp - prev.exp);
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Расходы за месяц</small><b>${mny(cur.exp)}</b></div>
    <div class="hs-row"><div><small>Прошлый месяц</small><b>${mny(prev.exp)}</b></div><div><small>Разница</small><b class="${dd > 0 ? 'neg' : 'pos'}">${dd > 0 ? '+' : dd < 0 ? '−' : ''}${mny(Math.abs(dd))}</b></div></div></div>`;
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

  const [cf, ct] = mr(y, m), [pf, pt] = mr(y, m - 1);
  const ct_ = buildTree(cf, ct, ui.order), pt_ = buildTree(pf, pt, ui.order);
  const tree = `<section class="card"><h3>Дерево расходов: ${MSHORT[m]} к ${MSHORT[(m + 11) % 12]}</h3>
    <div class="row dim-row"><small class="sp">Корень дерева</small>${orderTabs().replace('class="tabs sm"', 'class="tabs sm inl"')}</div>${orderLine()}
    ${treeRows(ct_, pt_, ui.order, 0, 't', true) || '<div class="empty">Нет расходов в этом месяце</div>'}
    <div class="hint">Нажми на строку — раскроются следующие уровни. Красное — расходы выросли.</div></section>`;

  const keys = Object.keys(S.budgets).filter(k => Number(S.budgets[k]) > 0).map(k => { const [d, id] = k.split(':'); return { k, d, id, n: item(d, id) }; }).filter(r => r.n && DIMS[r.d]);
  const withSp = keys.map(r => Object.assign(r, { lim: Number(S.budgets[r.k]), sp: dimSum(r.d, r.id, cf, ct) }));
  const totLim = withSp.reduce((s, r) => s + r.lim, 0), totSp = withSp.reduce((s, r) => s + r.sp, 0);
  const brows = withSp.map(r => {
    const p = r.sp / r.lim * 100;
    return `<div style="padding:8px 0"><div class="row lim-row"><span class="lim-name">${esc(r.n.icon)} ${esc(r.n.name)} <small class="muted">· ${DIMS[r.d].title}</small></span><span class="lim-val"><b class="${r.sp > r.lim ? 'neg' : ''}">${mny(r.sp)}</b> <small>/ ${mny(r.lim)}</small></span></div><div class="bar"><i class="${p > 100 ? 'over' : p > 80 ? 'warn' : ''}" style="width:${Math.min(100, p)}%"></i></div><small>${r.sp > r.lim ? 'Перебор ' + mny(r.sp - r.lim) : 'Осталось ' + mny(r.lim - r.sp)}</small></div>`;
  }).join('');
  const budget = `<section class="card"><div class="row"><h3 class="sp" style="margin:0">Лимиты на месяц</h3><button class="btn sm" data-act="budgets">Настроить</button></div>
    ${withSp.length ? `<div class="hint">Лимиты независимы: суммировать их не нужно. По каждому — потрачено / лимит.</div>${brows}` : '<div class="hint">Лимиты не заданы. Можно задать по любому пункту «На кого», «Где» или «На что» — появятся полоски прогресса.</div>'}</section>`;
  return hero(`${MONTHS[m]} ${y}`, sub, arrows) + chart + tree + budget;
}

/* ---- «На кого»: сводка ---- */
function renderWho() {
  const ri = rangeInfo(), arrows = periodArrows();
  if (ui.whoView && item('who', ui.whoView)) return renderWhoDetail(ri, arrows);
  let periodTot = 0, allTot = 0;
  const cards = S.dims.who.filter(t => !t.hidden || S.tx.some(x => x.type === 'expense' && x.whoId === t.id)).map(t => {
    const per = dimSum('who', t.id, ri.from, ri.to), all = dimSum('who', t.id);
    periodTot += per; allTot += all;
    const cnt = S.tx.filter(x => x.type === 'expense' && x.whoId === t.id).length;
    const bar = all > 0 ? `<div class="bar" style="height:10px;margin-top:10px"><i style="width:${Math.min(100, per / all * 100)}%;background:${validColor(t.color)}"></i></div>` : '';
    return `<button class="card tcard" data-act="who-open" data-id="${t.id}" style="width:calc(100% - 28px);text-align:left">
      <div class="row"><span class="dot" style="background:${tint(t.color)};width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:24px">${esc(dIcon(t))}</span>
        <span class="sp"><b style="font-size:18px">${esc(dName(t))}</b>${t.hint ? `<small style="display:block">${esc(t.hint)}</small>` : ''}</span>
        <span style="text-align:right"><b style="font-size:18px">${mny(per)}</b><small style="display:block">за период</small></span></div>
      ${bar}
      <div class="row" style="margin-top:8px"><small class="sp">Всего за всё время</small><b>${mny(all)}</b></div>
      ${cnt ? `<small class="muted">${cnt} ${ruPlural(cnt, 'операция', 'операции', 'операций')}</small>` : '<small class="muted">Пока нет трат</small>'}
    </button>`;
  }).join('');
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Потрачено за период</small><b>${mny(periodTot)}</b></div>
    <div class="hs-row"><div><small>Всего за всё время</small><b>${mny(allTot)}</b></div><div><small>Пунктов</small><b>${S.dims.who.length}</b></div></div></div>`;
  return hero(esc(ri.label), sub, arrows) + periodFilters(ri) + cards +
    `<div class="pad"><button class="btn block" data-act="m-list" data-t="who">Настроить «На кого»</button></div>
     <div class="hint" style="margin:12px 20px">«На кого» — первый уровень: человек или объект, на кого ушли деньги. Дальше — «Где» и «На что». Нажми на карточку — увидишь, где и на что тратилось.</div>`;
}
function renderWhoDetail(ri, arrows) {
  const t = item('who', ui.whoView);
  const per = dimSum('who', t.id, ri.from, ri.to), all = dimSum('who', t.id);
  let list = S.tx.filter(x => x.type === 'expense' && x.whoId === t.id && x.date >= ri.from && x.date <= ri.to).sort(cmpTx), note = '';
  if (!list.length) {
    const al = S.tx.filter(x => x.type === 'expense' && x.whoId === t.id).sort(cmpTx);
    if (al.length) { list = al; note = 'За выбранный период пусто — показываю все операции.'; }
  }
  const tree = buildTree(ri.from, ri.to, ['where', 'what'], x => x.whoId === t.id);
  const sub = `<div class="hero-sum"><div class="hs-main"><small>${esc(lbl(t))} за период</small><b>${mny(per)}</b></div>
    <div class="hs-row"><div><small>Всего за всё время</small><b>${mny(all)}</b></div><div><small>Операций</small><b>${list.length}</b></div></div></div>`;
  const br = `<section class="card"><button class="crumb" data-act="who-back">‹ Все «На кого»</button>
    ${note ? `<div class="hint">${note}</div>` : ''}
    <h3>Где → на что</h3>
    ${treeRows(tree, null, ['where', 'what'], 0, 'w' + t.id, false) || '<div class="empty">Нет расходов за период</div>'}
  </section>`;
  let html = '', curDay = '';
  const todayS = iso(new Date()), yest = iso(new Date(Date.now() - 864e5));
  list.slice(0, 80).forEach((x, i) => {
    if (x.date !== curDay) {
      if (i) html += '</div>';
      curDay = x.date;
      const nm = x.date === todayS ? 'Сегодня' : x.date === yest ? 'Вчера' : dayLabel(pdate(x.date));
      html += `<div class="day"><span>${esc(nm)}</span></div><div class="txs">`;
    }
    html += txRow(x);
  });
  if (list.length) html += '</div>';
  return hero(esc(dIcon(t) + ' ' + dName(t)), sub, arrows) + br + (html ? `<div class="pad" style="padding-bottom:0"><h3 style="margin:8px 4px 0;font-size:17px">Операции</h3></div>` + html : '<div class="empty">Пока пусто</div>');
}

/* ---- debts ---- */
function renderDebts() {
  let tot = 0, paidTot = 0;
  const cards = S.debts.map(d => {
    const paid = debtPaid(d.id), charged = debtCharged(d.id), init = round2((Number(d.initial) || 0) + charged), rest = Math.max(0, round2(init - paid));
    tot += rest; paidTot += paid;
    const pct = init > 0 ? Math.max(0, Math.min(100, paid / init * 100)) : 0;
    const cnt = S.tx.filter(x => x.debtId === d.id).length;
    return `<section class="card"><div class="row"><span style="font-size:26px">${esc(d.icon || '🏦')}</span><b class="sp" style="font-size:18px">${esc(d.name)}</b><b style="font-size:18px">${init > 0 ? mny(rest) : '—'}</b></div>
      ${init > 0 ? `<div class="bar" style="height:12px;margin-top:10px"><i style="width:${pct}%"></i></div><div class="row" style="margin-top:6px"><small class="sp">Выплачено ${mny(paid)} из ${mny(init)}</small><small>${Math.round(pct)}%</small></div>${rest === 0 ? '<div class="pos" style="margin-top:6px">🎉 Долг закрыт!</div>' : ''}` : `<div class="hint">Остаток не указан — нажми «Изменить» и впиши, сколько осталось платить.${paid ? ' Уже внесено платежей: ' + mny(paid) : ''}</div>`}
      ${charged ? `<div class="cred-hint ${srcOfDebt(d.id) || ''}">💳 Покупки картой: +${mny(charged)} (${S.tx.filter(x => isCredit(x) && srcDebt(x.paySource) === d).length} шт.) — уже в остатке</div>` : ''}
      <div class="row" style="margin-top:12px;gap:8px"><button class="btn primary sp" data-act="debt-pay" data-id="${d.id}">+ Платёж</button><button class="btn" data-act="debt-edit" data-id="${d.id}">Изменить</button></div>
      ${cnt ? `<div class="hint">Платежей: ${cnt} · <a href="#" data-act="debt-hist" data-id="${d.id}" style="color:#6df09b">история</a></div>` : ''}</section>`;
  }).join('');
  const sub = `<div class="hero-sum"><div class="hs-main"><small>Всего осталось выплатить</small><b>${mny(tot)}</b></div><div class="hs-row"><div><small>Уже выплачено</small><b class="pos">${mny(paidTot)}</b></div><div><small>Долгов</small><b>${S.debts.length}</b></div></div></div>`;
  const loose = S.tx.filter(x => x.type === 'expense' && isDebtTx(x) && !S.debts.some(d => d.id === x.debtId)).sort(cmpTx);
  const looseSum = round2(loose.reduce((t, x) => t + x.amount, 0));
  const looseCard = loose.length ? `<section class="card"><div class="row"><span style="font-size:24px">🏦</span><b class="sp" style="font-size:17px">Платежи по долгу без привязки</b><b>${mny(looseSum)}</b></div>
    <div class="hint">Эти платежи записаны как «Платёж по долгу», но не привязаны к Ozon или Сплиту (например, пришли из импорта). Открой платёж и выбери долг — он попадёт в остаток.</div>
    <div class="list" style="margin-top:8px">${loose.slice(0, 8).map(x => `<button class="li" data-act="edit" data-id="${x.id}"><span class="t"><b>${x.date.split('-').reverse().join('.')}</b><small>${esc([nodeFor('who', x.whoId) && dName(nodeFor('who', x.whoId)), x.note].filter(Boolean).join(' · '))}</small></span><b>${mny(x.amount)}</b></button>`).join('')}</div>${loose.length > 8 ? `<div class="hint">…и ещё ${loose.length - 8}</div>` : ''}</section>` : '';
  return hero('Долги', sub) + cards + looseCard + `<div class="pad"><button class="btn block" data-act="debt-add">+ Добавить долг</button></div><div class="hint" style="margin:12px 20px">Платёж записывается как расход «На что: Платёж по долгу» (где — «Обязательные платежи») и сразу уменьшает остаток. Удалишь операцию — остаток вернётся.</div>`;
}

/* ---- more ---- */
let installEvt = null;
function renderMore() {
  const it = (act, ic, t, s = '', extra = '') => `<button class="li" data-act="${act}" ${extra}><span class="ic">${ic}</span><span class="t"><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><span class="ar">›</span></button>`;
  const lst = (d, ic, s) => it('m-list', ic, `Кнопки «${DIMS[d].title}»`, `${S.dims[d].length}${lpCount(d) ? ` · скрыто ${lpCount(d)}` : ''} · ${s}`, `data-t="${d}"`);
  return hero('Ещё') + `<div class="pad"><div class="list">
    <div class="li" style="flex-direction:column;align-items:stretch;gap:8px;min-height:auto;padding:12px 14px">
      <span class="t"><b>Ввод суммы</b><small>клавиатура телефона открывается сразу на сумме, списки остаются на экране</small></span>
      <div class="tabs amt-mode" style="margin:0">
        <button class="${usePhoneKb() ? 'on' : ''}" data-act="amt-mode" data-v="phone">Клавиатура телефона</button>
        <button class="${usePhoneKb() ? '' : 'on'}" data-act="amt-mode" data-v="pad">Своя цифровая</button>
      </div>
    </div>
  </div></div><div class="pad"><div class="sec-h">Кнопки</div><div class="list">
    ${lst('who', '🧑', 'Я, жена, дети, родители, Kawasaki…')}
    ${lst('where', '📍', 'маркетплейс, магазины, аптека…')}
    ${lst('what', '🧾', 'продукты, электроника, МТС…')}
    ${lst('income', '💰', 'источники дохода')}
    ${it('m-accs', '👛', 'Счета и переводы', S.settings.showAccounts ? 'включены' : 'скрыты — всё на «Общем» счёте')}
    ${it('m-rules', '🏷️', 'Правила для импорта', `${S.rules.length} правил — для импорта CSV`)}
    ${it('budgets', '🎯', 'Лимиты на месяц', 'по «На кого», «Где» и «На что»')}
  </div></div><div class="pad"><div class="list">
    ${it('m-import', '📥', 'Импорт CSV', 'выписка из банка, ; или , · UTF-8 / Windows-1251')}
    ${it('m-export', '📤', 'Экспорт в CSV', 'дата, сумма, на_кого, где, на_что, заметка')}
    ${it('m-backup', '💾', 'Резервная копия (JSON)', 'скачать всё')}
    ${it('m-restore', '♻️', 'Восстановить из копии', 'заменит текущие данные')}
  </div></div><div class="pad"><div class="list">
    ${installEvt ? it('m-install', '📲', 'Установить приложение', 'на главный экран') : ''}
    ${it('m-demo', '🧪', 'Демо-данные', 'заменит все данные примером')}
    ${it('m-wipe', '🗑️', 'Стереть все данные', 'вернуть начальные списки')}
  </div></div>
  <div class="hint" style="margin:14px 22px">Данные хранятся только на этом устройстве (localStorage). Скрыть или удалить кнопку: зажми её в быстром вводе или открой «Ещё» → «Кнопки».<br>Делай резервную копию — например, раз в неделю.<br>Бюджет v3.4.3 · ${S.tx.length} ${ruPlural(S.tx.length, 'операция', 'операции', 'операций')}${S.migratedFrom ? `<br>Данные перенесены из v${S.migratedFrom}. Копия до переноса лежит на этом устройстве (ключ ${BK_KEY}).` : ''}</div>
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
  syncSaveBtn();
}
function syncSaveBtn() {
  const btn = $('#qa-save'); if (!btn || !qa) return;
  btn.disabled = !(parseFloat(qa.amount) > 0);
  btn.textContent = btn.disabled ? 'Введите сумму' : 'Сохранить';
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
    syncSaveBtn();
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
  const who0 = firstVisibleWho();
  qa = t ? { mode: 'edit', id: t.id, ts: t.ts, type: t.type, amount: String(t.amount), who: t.whoId || null, where: t.whereId || null, what: t.whatId || null, inc: t.incId || null, debtId: t.debtId || null, src: t.type === 'expense' && SRC_RE[t.paySource] ? t.paySource : 'general', date: t.date, note: t.note || '', acc: t.acc, to: t.to || null }
    : { mode: 'new', type: o.type || 'expense', amount: o.amount ? String(o.amount) : '', who: o.who || who0, where: o.where || null, what: o.what || null, inc: null, debtId: o.debtId || null, src: 'general', date: iso(new Date()), note: '', acc: null, to: null };
  if (qa.type === 'transfer' && !qa.to) setTransferDefaults();
  mini = null;
  const tt = $('#toast'); if (tt) tt.classList.remove('show');
  const phone = usePhoneKb();
  const amt = phone
    ? `<div class="qa-amt-wrap"><div class="qa-amt-inner"><input class="qa-amt" id="qa-amt" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="0" aria-label="Сумма"><span class="qa-rub">₽</span></div></div>`
    : `<div class="qa-amt" id="qa-amt"></div>`;
  const foot = phone
    ? `<div class="qa-bar"><button class="btn primary block" data-act="qa-ok" id="qa-save" disabled>Введите сумму</button></div>`
    : `<div class="keypad">${['1','2','3'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}<button class="k-del" data-act="key" data-k="del" aria-label="Стереть">⌫</button>
      ${['4','5','6'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}<button class="k-ok" data-act="qa-ok" aria-label="Сохранить">✓</button>
      ${['7','8','9'].map(k => `<button data-act="key" data-k="${k}">${k}</button>`).join('')}
      <button data-act="key" data-k=",">,</button><button data-act="key" data-k="0">0</button><button data-act="key" data-k="00">00</button></div>`;
  $('#qa-root').innerHTML = `<div class="qa ${phone ? 'phone' : 'pad'}" id="qa">
    <div class="qa-top"><button class="x" data-act="qa-close" aria-label="Закрыть">✕</button><div class="seg" id="qa-tabs"></div><button class="x" id="qa-del" data-act="qa-del" aria-label="Удалить">🗑</button></div>
    ${amt}
    <div class="qa-scroll">
      <div class="qa-meta"><div class="chips" id="qa-chips"></div><div id="qa-src"></div></div>
      <div id="qa-body"></div>
      <div class="qa-meta" style="padding-bottom:12px"><input class="input note" id="qa-note" placeholder="Заметка (необязательно)" maxlength="200" enterkeyhint="done"></div>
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
  qa = null; mini = null;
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
  const scr = $('.qa-scroll'), st = scr ? scr.scrollTop : 0;
  const tabs = [['expense', 'Расход'], ['income', 'Доход']];
  if (S.settings.showAccounts || qa.type === 'transfer') tabs.push(['transfer', 'Между счетами']);
  $('#qa-tabs').innerHTML = tabs.map(t => `<button class="${t[0]} ${qa.type === t[0] ? 'on' : ''}" data-act="qa-type" data-t="${t[0]}">${t[1]}</button>`).join('');
  paintAmount();
  $('#qa-del').style.visibility = qa.mode === 'edit' ? 'visible' : 'hidden';
  const today = iso(new Date()), yest = iso(new Date(Date.now() - 864e5));
  const other = qa.date !== today && qa.date !== yest;
  const dl_ = pdate(qa.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: pdate(qa.date).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  let chips = `<button class="chip ${qa.date === today ? 'on' : ''}" data-act="qa-date" data-v="${today}">Сегодня</button><button class="chip ${qa.date === yest ? 'on' : ''}" data-act="qa-date" data-v="${yest}">Вчера</button>
    <label class="chip ${other ? 'on' : ''}">📅 ${other ? esc(dl_) : 'Дата'}<input type="date" id="qa-date" value="${qa.date}" data-change="qa-date"></label>`;
  if (S.settings.showAccounts && qa.type !== 'transfer') {
    chips += `<label class="chip ${qa.acc ? 'on' : ''}">👛 ${qa.acc ? esc(account(qa.acc).name) : 'Счёт: авто'}<select data-change="qa-acc"><option value="">Авто</option>${S.accounts.map(a => `<option value="${a.id}" ${qa.acc === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label>`;
  }
  $('#qa-chips').innerHTML = chips;
  paintSrc();
  $('#qa-body').innerHTML = qaBody();
  if (scr) scr.scrollTop = st;
}
function paintSrc() {
  const el = $('#qa-src'); if (!el || !qa) return;
  const wi = item('what', qa.what);
  if (qa.type !== 'expense' || (wi && wi.debt)) { el.innerHTML = ''; return; }
  el.innerHTML = `<div class="srcsel" role="radiogroup" aria-label="Чем оплатил"><span class="srcl">Оплата</span>${Object.keys(PAY_SRC).map(k => `<button type="button" role="radio" aria-checked="${qa.src === k}" class="${k} ${qa.src === k ? 'on' : ''}" data-act="qa-src" data-v="${k}">${k === 'general' ? '' : '💳 '}${PAY_SRC[k]}</button>`).join('')}</div>${qa.src !== 'general' ? `<div class="srchint ${qa.src}">В кредит: не уменьшит остаток, добавит долг «${esc((srcDebt(qa.src) || { name: PAY_SRC[qa.src] }).name)}»</div>` : ''}`;
}
const tile = (act, id, n, on, extra = '') => `<button class="tile ${on ? 'on' : ''}" data-act="${act}" data-id="${esc(id)}" ${extra}${act === 'qa-what' || act === 'qa-inc' ? ` data-lp="${act === 'qa-inc' ? 'income' : 'what'}"` : ''}><span class="ti" style="background:${tint(n.color)}">${esc(dIcon(n))}</span><span class="tn">${esc(dName(n))}</span>${n.hint ? `<span class="th">${esc(n.hint)}</span>` : ''}</button>`;
const addTile = (d, cls = 'tile') => `<button class="${cls} add" data-act="qa-add" data-d="${d}" aria-label="Добавить в список «${esc((DIMS[d] || { title: 'Долги' }).title)}»">${cls === 'wt' ? '<span class="wi">＋</span><span class="wn">Добавить</span>' : '<span class="ti">＋</span><span class="tn">Добавить</span>'}</button>`;
function qaBody() {
  if (qa.type === 'transfer') {
    const t = (act, cur) => S.accounts.map(a => tile(act, a.id, { name: a.name, icon: a.icon, color: '#6aa9ff' }, cur === a.id)).join('');
    return `<div class="qa-grid"><div class="tgroup">Откуда</div>${t('qa-from', qa.acc)}<div class="tgroup">Куда</div>${t('qa-to', qa.to)}<div class="tgroup" style="text-transform:none">Перевод между своими счетами — это не расход. Нажми «Сохранить».</div></div>`;
  }
  if (qa.type === 'income') {
    return `<div class="qa-sec"><div class="qa-sec-h">Откуда доход</div><div class="qa-grid in">${visItems('income', qa.inc).map(c => tile('qa-inc', c.id, c, qa.inc === c.id)).join('')}${addTile('income')}</div></div>`;
  }
  const who = `<div class="qa-sec"><div class="qa-sec-h"><span class="n">1</span>На кого</div><div class="chips who">${visItems('who', qa.who).map(t => `<button data-lp="who" class="tchip ${qa.who === t.id ? 'on' : ''}" data-act="qa-who" data-id="${esc(t.id)}" style="${qa.who === t.id ? 'border-color:' + validColor(t.color) + ';background:' + tint(t.color) : ''}">${esc(dIcon(t))} ${esc(dName(t))}${t.hint ? ` <small>${esc(t.hint)}</small>` : ''}</button>`).join('')}<button class="tchip add" data-act="qa-add" data-d="who" aria-label="Добавить в «На кого»">＋</button></div></div>`;
  const where = `<div class="qa-sec"><div class="qa-sec-h"><span class="n">2</span>Где <small>${qa.where ? '' : 'не выбрал — подставлю по «На что»'}</small></div><div class="wgrid">${visItems('where', qa.where).map(w => `<button data-lp="where" class="wt ${qa.where === w.id ? 'on' : ''}" data-act="qa-where" data-id="${esc(w.id)}"><span class="wi" style="background:${tint(w.color)}">${esc(dIcon(w))}</span><span class="wn">${esc(dName(w))}</span></button>`).join('')}${addTile('where', 'wt')}</div></div>`;
  const wi = item('what', qa.what);
  let what;
  if (wi && wi.debt) {
    what = `<div class="qa-sec"><div class="qa-sec-h"><span class="n">3</span>На что</div><div class="qa-grid"><button class="tile wide" data-act="qa-back"><span>‹</span><span class="ti" style="background:${tint(wi.color)};width:34px;height:34px;font-size:20px">${esc(wi.icon)}</span><span>${esc(wi.name)} — какой долг?</span></button>${S.debts.map(d => tile('qa-debt', d.id, { name: d.name, icon: d.icon || '🏦', color: '#f97316' }, qa.debtId === d.id)).join('')}${addTile('debt')}</div></div>`;
  } else {
    what = `<div class="qa-sec"><div class="qa-sec-h"><span class="n">3</span>На что <small>тап — и готово</small></div><div class="qa-grid dense">${visItems('what', qa.what).map(w => tile('qa-what', w.id, w, qa.what === w.id)).join('')}${addTile('what')}</div></div>`;
  }
  return who + where + what;
}
function qaSave() {
  const amount = round2(parseFloat(qa.amount));
  if (!(amount > 0)) return qaFail('Сначала введи сумму');
  qa.note = $('#qa-note').value.trim();
  let tx;
  if (qa.type === 'transfer') {
    if (!qa.acc || !qa.to || qa.acc === qa.to) return qaFail('Выбери два разных счёта');
    tx = { type: 'transfer', date: qa.date, amount, acc: qa.acc, to: qa.to, note: qa.note };
  } else if (qa.type === 'income') {
    const ii = item('income', qa.inc);
    if (!ii) return qaFail('Выбери, откуда доход');
    const acc = S.settings.showAccounts ? (qa.acc || ii.acc || 'main') : 'main';
    tx = { type: 'income', date: qa.date, amount, incId: ii.id, acc: S.accounts.some(a => a.id === acc) ? acc : 'main', note: qa.note };
  } else {
    const wi = item('what', qa.what);
    if (!wi) return qaFail('Выбери «На что»');
    if (wi.debt && !S.debts.some(d => d.id === qa.debtId)) { updateQA(); return qaFail('Выбери, какой долг платишь'); }
    const whoId = item('who', qa.who) ? qa.who : (item('who', 'who_me') ? 'who_me' : S.dims.who[0].id);
    const whereId = item('where', qa.where) ? qa.where : defaultWhere(wi.id);
    const acc = S.settings.showAccounts ? (qa.acc || wi.acc || 'main') : 'main';
    tx = { type: 'expense', date: qa.date, amount, whoId, whereId, whatId: wi.id, acc: S.accounts.some(a => a.id === acc) ? acc : 'main', note: qa.note };
    if (wi.debt) tx.debtId = qa.debtId;
    tx.paySource = !wi.debt && SRC_RE[qa.src] ? qa.src : 'general';
    if (tx.paySource !== 'general') ensureSrcDebt(tx.paySource);
  }
  if (qa.mode === 'edit') {
    const i = S.tx.findIndex(x => x.id === qa.id);
    if (i >= 0) S.tx[i] = Object.assign({ id: qa.id, ts: qa.ts }, tx);
    save(); closeQA(); render(); toast('Изменено');
  } else {
    tx.id = uid(); tx.ts = Date.now();
    S.tx.push(tx); save();
    const n = tx.type === 'transfer' ? 'Перевод' : tx.type === 'income' ? nodeFor('income', tx.incId).name : [nodeFor('what', tx.whatId).name, nodeFor('where', tx.whereId).name, nodeFor('who', tx.whoId).name].join(' · ');
    closeQA();
    const ri = rangeInfo();
    if (ui.period !== 'all' && (tx.date < ri.from || tx.date > ri.to)) { ui.anchor = tx.date; if (ui.period === 'custom') ui.period = 'month'; }
    render();
    toast(`${tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : ''}${money(amount)} · ${n}`, { label: 'Отменить', fn: () => { S.tx = S.tx.filter(x => x.id !== tx.id); save(); render(); } });
  }
}

/* ---------- мини-диалог «+» (добавить пункт прямо из ввода или настроек) ---------- */
let mini = null;
const MINI_EMOJIS = ['🏠','🛠️','🏍️','🚗','🧳','🐱','🐶','🎮','🛒','🥦','☕','💊','🎁','📦','📚','💡','👕','🔌'];
const MINI_TITLES = { who: 'Новый пункт «На кого»', where: 'Новое место «Где»', what: 'Новый пункт «На что»', income: 'Новый источник дохода', debt: 'Новый долг' };
function miniHtml() {
  const m = mini, d = m.dim;
  return `<div class="mini-dlg" id="mini"><div class="mini-card">
    <h3>${MINI_TITLES[d]}</h3>
    <input class="input" id="md-name" placeholder="Название" maxlength="40" autocomplete="off" enterkeyhint="done">
    ${d === 'debt' ? '<input class="input" id="md-rest" inputmode="decimal" placeholder="Остаток долга, ₽ (можно позже)" style="margin-top:8px">' : ''}
    <div class="row" style="margin-top:10px;gap:10px;align-items:flex-start"><input class="input" id="md-icon" value="${esc(m.icon)}" maxlength="8" style="width:64px;flex:0 0 64px;font-size:26px;text-align:center;padding:0" aria-label="Эмодзи">
      <div class="emojis mini-emojis">${MINI_EMOJIS.map(e => `<button data-act="mini-emoji" data-e="${e}" class="${e === m.icon ? 'on' : ''}">${e}</button>`).join('')}</div></div>
    ${d === 'debt' ? '' : `<div class="swatches" style="margin-top:10px">${COLORS.map(c => `<button class="sw ${c === m.color ? 'on' : ''}" data-act="mini-color" data-c="${c}" style="background:${c}" aria-label="Цвет"></button>`).join('')}</div>`}
    <div class="row" style="margin-top:14px;gap:8px"><button class="btn sp" data-act="mini-cancel">Отмена</button><button class="btn primary sp" data-act="mini-ok">Добавить</button></div>
  </div></div>`;
}
function openMini(dim, after) {
  mini = { dim, icon: { who: '🙂', where: '📍', what: '🏷️', income: '💰', debt: '🏦' }[dim], color: COLORS[Math.floor(Math.random() * COLORS.length)], after };
  const host = $('#qa') || document.body;
  host.insertAdjacentHTML('beforeend', miniHtml());
  const n = $('#md-name'); if (n) n.focus();
}
function closeMini() { const e = $('#mini'); if (e) e.remove(); mini = null; }
function miniCommit() {
  const m = mini, name = val('#md-name').trim();
  if (!name) { toast('Введи название'); const n = $('#md-name'); if (n) n.focus(); return; }
  const icon = val('#md-icon').trim() || m.icon, color = validColor(m.color);
  let id;
  if (m.dim === 'debt') {
    id = 'd_' + uid();
    S.debts.push({ id, name, icon, initial: Math.max(0, parseAmount(val('#md-rest')) || 0) });
  } else {
    id = insertItem(S.dims, m.dim, mkItem(m.dim + '_' + uid(), name, icon, color, m.dim === 'what' ? { defWhere: qa && qa.where || '' } : {})).id;
  }
  save();
  const after = m.after;
  closeMini();
  if (qa) {
    if (m.dim === 'who') qa.who = id; else if (m.dim === 'where') qa.where = id; else if (m.dim === 'what') { qa.what = id; qa.debtId = null; } else if (m.dim === 'income') qa.inc = id; else if (m.dim === 'debt') qa.debtId = id;
    updateQA();
    const on = $('#qa-body .on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  }
  if (after) after(id);
  toast(`Добавлено: ${icon} ${name}`);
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
/* ---------- v3.3: сверка остатка ---------- */
let rec = null;
/* счета выключены — все операции на «Общем», сверяем общий остаток трекера */
const recPooled = () => !S.settings.showAccounts;
const recTrackerBal = id => recPooled() ? round2(S.accounts.reduce((t, a) => t + accBalance(a.id), 0)) : accBalance(id);
const recTxAcc = id => recPooled() ? 'main' : id;
const recIsYandex = id => id === 'yandex' || recPooled();
const recInterestId = () => S.interestAlias && item('income', S.interestAlias) ? S.interestAlias : (item('income', 'inc_interest') ? 'inc_interest' : 'inc_other');
function recEnsureInterest() {
  if (item('income', recInterestId()) && recInterestId() !== 'inc_other') return recInterestId();
  seedInterest(S);
  if (item('income', 'inc_interest') || (S.interestAlias && item('income', S.interestAlias))) return recInterestId();
  S.dims.income.push(mkItem('inc_interest', 'Проценты', '📈', '#34d399', { acc: 'yandex' }));
  return 'inc_interest';
}
const dmy = s => String(s || '').split('-').reverse().join('.');
function recDiff() {
  if (!rec) return NaN;
  const v = parseAmount(rec.val);
  return isFinite(v) ? round2(v - rec.bal) : NaN;
}
function recPreviewHtml() {
  const d = recDiff(), a = account(rec.accId);
  if (!isFinite(d)) return `<div class="rec-prev muted">Введи сумму, которая реально на счёте</div>`;
  if (Math.abs(d) < 0.005) return `<div class="rec-prev ok">✅ Всё сходится</div>`;
  if (d > 0) return `<div class="rec-prev pos"><span>Разница</span><b>+${mny(d)}</b><small>${recIsYandex(rec.accId) ? 'Запишем как доход «Проценты»' : 'Запишем как доход «Прочий доход»'} с заметкой «Сверка остатка»</small></div>`;
  return `<div class="rec-prev neg"><span>Разница</span><b>−${mny(-d)}</b><small>⚠️ В трекере больше, чем на счёте «${esc(a.name)}». Скорее всего, есть незаписанная трата.</small></div>`;
}
function recButtonsHtml() {
  const d = recDiff();
  if (!isFinite(d)) return `<button class="btn primary block" disabled>Записать</button>`;
  if (Math.abs(d) < 0.005) return `<button class="btn primary block" data-act="rec-zero">Готово — всё сходится</button>`;
  if (d > 0) return `<button class="btn primary block" data-act="rec-save"><span>Записать +${mny(d)}</span></button>`;
  if (rec.confirmNeg) return `<button class="btn danger block" data-act="rec-exp"><span>Записать трату ${mny(-d)}<br><small>«Прочее» на «Я»</small></span></button>
    <button class="btn block" style="margin-top:10px" data-act="rec-cancel-neg">Отмена</button>`;
  return `<button class="btn block rec-warn" data-act="rec-neg">Записать как трату…</button>`;
}
function recSheet(id) {
  rec = { accId: id, bal: recTrackerBal(id), val: '', date: iso(new Date()), confirmNeg: false };
  const fn = () => {
    const a = account(rec.accId);
    return {
      title: 'Сверить остаток',
      html: `<div class="rec-acc">${esc(a.icon)} <b>${esc(a.name)}</b>${a.lastReconcile ? `<small>Последняя сверка: ${dmy(a.lastReconcile)}</small>` : ''}</div>
      <div class="rec-cur"><span>Сейчас в трекере</span><b>${rec.bal < 0 ? '−' : ''}${mny(Math.abs(rec.bal))}</b></div>
      ${recPooled() ? '<div class="hint rec-hint">Счета выключены — сверяем общий остаток трекера (все операции на «Общем» счёте).</div>' : ''}
      <label class="f" for="rec-val">Реально на счёте, ₽</label>
      <input class="input rec-inp" id="rec-val" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" placeholder="0" value="${esc(rec.val)}">
      <div id="rec-prev">${recPreviewHtml()}</div>
      <label class="f" for="rec-date">Дата</label>
      <input class="input" id="rec-date" type="date" value="${esc(rec.date)}">
      <div id="rec-btns" style="margin-top:16px">${recButtonsHtml()}</div>`,
      mount: b => { const i = b.querySelector('#rec-val'); if (i && !rec.val) setTimeout(() => { try { i.focus({ preventScroll: true }); } catch (e) {} }, 250); },
    };
  };
  fn.recId = id; return fn;
}
function recUpdate() {
  const p = $('#rec-prev'), b = $('#rec-btns');
  if (p) p.innerHTML = recPreviewHtml();
  if (b) b.innerHTML = recButtonsHtml();
}
function recMark() { const a = S.accounts.find(x => x.id === rec.accId); if (a) a.lastReconcile = rec.date; }

/* ---------- accounts ---------- */
function accsSheet() {
  return {
    title: 'Счета',
    html: `<div class="list"><label class="li switch" style="cursor:pointer"><span class="t"><b>Показывать счета и переводы</b><small>Выключено — все операции на одном счёте «Общий»</small></span><input type="checkbox" id="acc-toggle" data-change="acc-toggle" ${S.settings.showAccounts ? 'checked' : ''}></label></div>
      <div class="hint">Идея: зарплата → «ВТБ» → алименты с ВТБ → перевод на «Яндекс» (накопительный, ежедневный %). Перевод — это не расход. Проценты от Яндекса можно записать сверкой: открой счёт и нажми «Сверить остаток».</div>
      <div class="list" style="margin-top:8px">${S.accounts.map(a => `<button class="li" data-act="acc-open" data-id="${a.id}"><span class="ic">${esc(a.icon)}</span><span class="t"><b>${esc(a.name)}</b><small>${esc(a.note || '')}</small>${a.lastReconcile ? `<small>Последняя сверка: ${esc(a.lastReconcile.split('-').reverse().join('.'))}</small>` : ''}</span><b class="${accBalance(a.id) < 0 ? 'neg' : ''}">${mny(accBalance(a.id))}</b></button>`).join('')}</div>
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
      ${id ? `<button class="btn block rec-btn" style="margin-top:10px" data-act="rec-open" data-id="${esc(id)}">⚖️ Сверить остаток</button>
      <div class="hint ctr">${a.lastReconcile ? 'Последняя сверка: ' + esc(a.lastReconcile.split('-').reverse().join('.')) : 'Сверки ещё не было'}</div>` : ''}
      ${id && id !== 'main' ? '<button class="btn danger block" style="margin-top:10px" data-act="ac-del">Удалить счёт</button>' : ''}`,
  });
  fn.accId = id; return fn;
}


/* ---------- списки (настройки): «На кого», «Где», «На что», «Доходы» ---------- */
function listsSheet() {
  const d = ui.listTab, arr = S.dims[d];
  const tabs = ['who', 'where', 'what', 'income'].map(k => `<button class="${d === k ? 'on' : ''}" data-act="lists-tab" data-t="${k}">${DIMS[k].title}</button>`).join('');
  const intro = { who: 'Первый уровень: на кого ушли деньги. «Я» — всегда первый, «Командировка» — всегда последняя.', where: 'Второй уровень: в каком месте или канале заплатил.', what: 'Третий уровень: что купил. Тап по пункту в быстром вводе сразу сохраняет трату.', income: 'Источники дохода — для вкладки «Доход».' }[d];
  const row = t => `<div class="li btn-li ${t.hidden ? 'is-hidden' : ''}">
      <button class="row sp" data-act="item-edit" data-d="${d}" data-id="${esc(t.id)}" style="gap:10px;min-height:48px;text-align:left">
        <span class="ic" style="background:${tint(t.color)}">${esc(dIcon(t))}</span>
        <span class="t"><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}${t.hidden ? '<small class="hid-tag">🙈 скрыта</small>' : ''}</span></button>
      ${t.first || t.last ? '<span class="mini" style="opacity:.35;display:grid;place-items:center">📌</span>' : `<span class="ord"><button class="mini sq" data-act="item-up" data-d="${d}" data-id="${esc(t.id)}" aria-label="Выше">↑</button><button class="mini sq" data-act="item-down" data-d="${d}" data-id="${esc(t.id)}" aria-label="Ниже">↓</button></span>`}
      <button class="mini sq del" data-act="lp-open-del" data-d="${d}" data-id="${esc(t.id)}" aria-label="Удалить">🗑</button>
      <label class="sw2" title="${t.hidden ? 'Показать в быстром вводе' : 'Скрыть из быстрого ввода'}"><input type="checkbox" data-change="item-vis" data-d="${d}" data-id="${esc(t.id)}" ${t.hidden ? '' : 'checked'} aria-label="Показывать в быстром вводе"><i></i></label>
    </div>`;
  const personal = d === 'who' && arr.some(t => t.id !== 'who_me' && !t.hidden);
  return {
    title: 'Кнопки',
    html: `<div class="tabs sm">${tabs}</div>
      <div class="hint" style="margin-top:0">${intro} Переключатель — показывать кнопку в быстром вводе. Скрытая кнопка пропадает из ввода, но её история остаётся в отчётах. Нажми на название, чтобы переименовать.</div>
      
      <div class="list">${arr.map(row).join('')}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="item-new" data-d="${d}">＋ Добавить в «${DIMS[d].title}»</button>
      ${d === 'who' ? `<button class="btn block" style="margin-top:10px" data-act="clean-slate" ${personal ? '' : 'disabled'}>🧹 Начать с чистого листа</button>
      <div class="hint">Скроет все пункты «На кого», кроме «Я» — удобно для друга. Ничего не удаляется, вернуть можно переключателями выше.</div>` : ''}`,
  };
}
function itemSheet(d, init) {
  const te = Object.assign({ id: null, name: '', hint: '', icon: '🏷️', color: COLORS[Math.floor(Math.random() * COLORS.length)], defWhere: '', acc: '' }, init || {});
  te.dim = d;
  const fn = () => ({
    title: te.id ? te.name || DIMS[d].title : 'Новый пункт',
    html: `<label class="f">Название</label><input class="input" id="te-name" value="${esc(te.name)}" maxlength="40" placeholder="Например: Дача">
      <label class="f">Пояснение (необязательно)</label><input class="input" id="te-hint" value="${esc(te.hint)}" maxlength="40" placeholder="например: Рязань">
      <label class="f">Иконка</label><input class="input" id="te-icon" value="${esc(te.icon)}" maxlength="8" style="font-size:24px;text-align:center;margin-bottom:8px">
      <div class="emojis">${EMOJIS.map(e => `<button data-act="te-emoji" data-e="${e}" class="${e === te.icon ? 'on' : ''}">${e}</button>`).join('')}</div>
      <label class="f">Цвет</label><div class="swatches">${COLORS.map(c => `<button class="sw ${c === te.color ? 'on' : ''}" data-act="te-color" data-c="${c}" style="background:${c}"></button>`).join('')}<input type="color" id="te-color" value="${validColor(te.color)}" style="width:40px;height:40px;border:0;background:none;padding:0" data-change="te-color"></div>
      ${d === 'what' ? `<label class="f">Где обычно (подставляется, пока нет истории)</label><select class="input" id="te-where"><option value="">— не задано —</option>${S.dims.where.map(w => `<option value="${w.id}" ${te.defWhere === w.id ? 'selected' : ''}>${esc(w.icon + ' ' + w.name)}</option>`).join('')}</select>` : ''}
      ${(d === 'what' || d === 'income') && S.settings.showAccounts ? `<label class="f">Счёт по умолчанию</label><select class="input" id="te-acc"><option value="">— авто —</option>${S.accounts.map(a => `<option value="${a.id}" ${te.acc === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select>` : ''}
      ${te.debt ? '<div class="hint">Этот пункт связан с разделом «Долги»: при выборе спросит, какой долг платишь.</div>' : ''}
      <button class="btn primary block" style="margin-top:18px" data-act="te-save">Сохранить</button>
      ${te.id && !te.locked ? '<button class="btn danger block" style="margin-top:10px" data-act="te-del">Удалить</button>' : (te.id ? '<div class="hint">Системный пункт — удалить нельзя, но можно переименовать.</div>' : '')}`,
  });
  fn.te = te; return fn;
}
function teCurrent() { const f = sheetStack[sheetStack.length - 1]; return f && f.te; }
function moveItem(d, id, dir) {
  const arr = S.dims[d], i = arr.findIndex(t => t.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length || arr[j].first || arr[j].last || arr[i].first || arr[i].last) return;
  [arr[i], arr[j]] = [arr[j], arr[i]]; save();
}
function deleteBlockReason(d, it) {
  if (it.locked) {
    if (d === 'who') return '«Я» удалить нельзя: должен остаться хотя бы один пункт «На кого».';
    if (it.debt) return '«Платёж по долгу» связан с разделом «Долги» — удалить нельзя. Можно скрыть.';
    if (d === 'income') return '«Прочий доход» — системный пункт: сюда попадают доходы без источника. Удалить нельзя, можно скрыть.';
    return `«${it.name}» — системный пункт: сюда переносятся записи удалённых кнопок. Удалить нельзя, можно скрыть.`;
  }
  if (d === 'who' && S.dims.who.length <= 1) return 'Должен остаться хотя бы один пункт «На кого».';
  return '';
}
function hideBlockReason(d, it) {
  if (it.hidden) return '';
  if (d === 'who' && S.dims.who.filter(x => !x.hidden).length <= 1) return 'Нельзя скрыть последний видимый пункт «На кого».';
  return '';
}
const fbName = d => (item(d, DIMS[d].fb) || { name: 'Прочее' }).name;
/* собственно удаление (без вопросов): операции уходят в системный пункт уровня */
function removeItem(d, id) {
  const it = item(d, id); if (!it || deleteBlockReason(d, it)) return 0;
  const f = F(d), n = itemTxCount(d, id);
  S.tx.forEach(x => { if (x[f] === id) x[f] = DIMS[d].fb; });
  S.dims[d] = S.dims[d].filter(x => x.id !== id);
  S.rules.forEach(r => { if (d === 'where' && r.whereId === id) r.whereId = ''; if (d === 'what' && r.whatId === id) r.whatId = ''; if (d === 'income' && r.incId === id) r.incId = ''; });
  S.rules = S.rules.filter(r => r.whereId || r.whatId || r.incId);
  S.dims.what.forEach(w => { if (w.defWhere === id) w.defWhere = ''; });
  delete S.budgets[d + ':' + id];
  if (ui.f[d] === id) ui.f[d] = ''; if (d === 'who' && ui.whoView === id) ui.whoView = '';
  if (qa) { if (d === 'who' && qa.who === id) qa.who = firstVisibleWho(); if (d === 'where' && qa.where === id) qa.where = null; if (d === 'what' && qa.what === id) qa.what = null; if (d === 'income' && qa.inc === id) qa.inc = null; }
  save(); return n + 1;
}
/* вернуть true, если скрыто/показано; иначе причина */
function setHidden(d, id, hidden) {
  const it = item(d, id); if (!it) return false;
  if (hidden) { const why = hideBlockReason(d, it); if (why) { toast(why); return false; } it.hidden = true; }
  else delete it.hidden;
  if (qa && hidden) {
    if (d === 'who' && qa.who === id) qa.who = firstVisibleWho();
    if (d === 'where' && qa.where === id) qa.where = null;
  }
  save(); return true;
}

/* ---------- меню кнопки: долгое нажатие в быстром вводе / 🗑 в настройках ---------- */
let lp = null; // { dim, id, view: 'menu'|'rename'|'del' }
function lpHtml() {
  const d = lp.dim, it = item(d, lp.id);
  if (!it) return '';
  const n = itemTxCount(d, lp.id);
  const head = `<div class="lp-head"><span class="ic" style="background:${tint(it.color)}">${esc(dIcon(it))}</span><span class="t"><b>${esc(it.name)}</b><small>«${DIMS[d].title}»${n ? ` · записей: ${n}` : ''}${it.hidden ? ' · скрыта' : ''}</small></span></div>`;
  let body;
  if (lp.view === 'rename') {
    body = `<label class="f">Название</label><input class="input" id="lp-name" value="${esc(it.name)}" maxlength="40" autocomplete="off" enterkeyhint="done">
      <label class="f">Пояснение (необязательно)</label><input class="input" id="lp-hint" value="${esc(it.hint || '')}" maxlength="40" autocomplete="off" enterkeyhint="done">
      <label class="f">Эмодзи</label><div class="row" style="gap:10px;align-items:flex-start"><input class="input" id="lp-icon" value="${esc(it.icon)}" maxlength="8" style="width:64px;flex:0 0 64px;font-size:26px;text-align:center;padding:0">
      <div class="emojis lp-emojis">${MINI_EMOJIS.map(e => `<button data-act="lp-emoji" data-e="${e}" class="${e === it.icon ? 'on' : ''}">${e}</button>`).join('')}</div></div>
      <div class="row" style="margin-top:14px;gap:8px"><button class="btn sp" data-act="lp-back">Назад</button><button class="btn primary sp" data-act="lp-rename-save">Сохранить</button></div>`;
  } else if (lp.view === 'del') {
    const why = deleteBlockReason(d, it);
    if (why) {
      body = `<div class="lp-note">${esc(why)}</div>
        ${it.hidden ? '' : '<button class="lp-act" data-act="lp-hide">🙈 Скрыть из быстрого ввода</button>'}
        <button class="lp-act" data-act="lp-cancel">Отмена</button>`;
    } else if (n > 0) {
      body = `<div class="lp-note warn">Есть ${n} ${plural(n, 'запись', 'записи', 'записей')} с этой кнопкой — при удалении они уйдут в «${esc(fbName(d))}». Можно вместо этого скрыть кнопку: тогда история останется как есть.</div>
        ${it.hidden ? '' : '<button class="lp-act" data-act="lp-hide">🙈 Скрыть вместо удаления</button>'}
        <button class="lp-act danger" data-act="lp-del-confirm">Удалить и перенести ${n} в «${esc(fbName(d))}»</button>
        <button class="lp-act" data-act="lp-cancel">Отмена</button>`;
    } else {
      body = `<div class="lp-note">Записей с этой кнопкой нет — её можно удалить без последствий.</div>
        <button class="lp-act danger" data-act="lp-del-confirm">Удалить</button>
        <button class="lp-act" data-act="lp-cancel">Отмена</button>`;
    }
  } else {
    const hb = hideBlockReason(d, it);
    body = `<button class="lp-act" data-act="lp-hide">${it.hidden ? '👁 Показать в быстром вводе' : '🙈 Скрыть из быстрого ввода'}<small>${it.hidden ? 'вернуть кнопку' : hb ? esc(hb) : 'история останется в отчётах'}</small></button>
      <button class="lp-act" data-act="lp-rename">✏️ Переименовать<small>название, пояснение, эмодзи</small></button>
      <button class="lp-act danger" data-act="lp-del">🗑 Удалить<small>${deleteBlockReason(d, it) ? 'нельзя — объясню почему' : n ? `есть ${n} ${plural(n, 'запись', 'записи', 'записей')}` : 'записей нет'}</small></button>
      <button class="lp-act" data-act="lp-cancel">Отмена</button>`;
  }
  return `<div class="lp" id="lp"><div class="lp-back" data-act="lp-cancel"></div><div class="lp-panel"><div class="lp-grab"></div>${head}${body}</div></div>`;
}
function plural(n, a, b, c) { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c; }
function openLp(d, id, view = 'menu') {
  if (!LP_DIMS.includes(d) || !item(d, id)) return;
  lp = { dim: d, id, view };
  const ae = document.activeElement; if (ae && ae.blur && ae !== document.body) ae.blur();
  paintLp();
}
function paintLp() {
  const old = $('#lp'); if (old) old.remove();
  if (lp) document.body.insertAdjacentHTML('beforeend', lpHtml());
}
function closeLp() { const e = $('#lp'); if (e) e.remove(); lp = null; }
function refreshAfterLp() {
  if (qa) updateQA();
  if (sheetStack.length) refreshSheet();
  render();
}

/* ---- долгое нажатие ---- */
let lpPress = null, lpSuppress = false;
const LP_MS = 500, LP_MOVE = 10;
function lpTarget(e) { return e.target && e.target.closest ? e.target.closest('[data-lp]') : null; }
document.addEventListener('pointerdown', e => {
  lpSuppress = false;
  if (e.button && e.button !== 0) return;
  const el = lpTarget(e); if (!el || lp) return;
  lpPress = { el, x: e.clientX, y: e.clientY, t: setTimeout(() => { if (lpPress) { const t = lpPress; lpPress = null; lpSuppress = true; if (navigator.vibrate) navigator.vibrate(25); openLp(t.el.dataset.lp, t.el.dataset.id); } }, LP_MS) };
}, true);
document.addEventListener('pointermove', e => {
  if (lpPress && Math.hypot(e.clientX - lpPress.x, e.clientY - lpPress.y) > LP_MOVE) { clearTimeout(lpPress.t); lpPress = null; }
}, true);
const lpEnd = () => { if (lpPress) { clearTimeout(lpPress.t); lpPress = null; } };
document.addEventListener('pointerup', lpEnd, true);
document.addEventListener('pointercancel', lpEnd, true);

document.addEventListener('contextmenu', e => {
  const el = lpTarget(e); if (!el) return;
  e.preventDefault(); lpEnd();
  if (!lp) { lpSuppress = true; openLp(el.dataset.lp, el.dataset.id); }
});

function budgetsSheet() {
  return {
    title: 'Лимиты на месяц',
    html: `<div class="hint">Пусто или 0 — без лимита. Лимиты независимы: можно ограничить и человека («Жена»), и место («Магазины»), и статью («Кофе»). Прогресс — на «Отчётах», а на главной — у сектора круга.</div>
      ${['who', 'where', 'what'].map(d => `<div class="tgroup" style="margin:12px 4px 4px;text-transform:uppercase;font-size:12px;color:var(--muted)">${DIMS[d].title}</div><div class="list">${S.dims[d].map(c => `<div class="li"><span class="ic" style="background:${tint(c.color)}">${esc(c.icon)}</span><span class="t"><b>${esc(c.name)}</b></span><input class="input" data-bud="${d}:${esc(c.id)}" inputmode="numeric" placeholder="без лимита" value="${S.budgets[d + ':' + c.id] || ''}" style="width:130px;text-align:right;min-height:44px"></div>`).join('')}</div>`).join('')}
      <button class="btn primary block" style="margin-top:16px" data-act="bud-save">Сохранить</button>`,
  };
}

/* ---------- debts ---------- */
function debtSheet(id) {
  const d = id ? S.debts.find(x => x.id === id) : { name: '', icon: '🏦', initial: 0 };
  const paid = id ? debtPaid(id) : 0, rest = id ? Math.max(0, debtRest(d)) : 0;
  const fn = () => ({
    title: id ? d.name : 'Новый долг',
    html: `<label class="f">Название</label><input class="input" id="db-name" value="${esc(d.name)}" maxlength="40" placeholder="Например: Кредитка">
      <label class="f">Иконка</label><input class="input" id="db-icon" value="${esc(d.icon || '🏦')}" maxlength="8" style="font-size:24px;text-align:center">
      <label class="f">Остаток долга сейчас, ₽</label><input class="input" id="db-rest" inputmode="decimal" value="${rest || ''}" placeholder="0">
      <div class="hint">${id ? `Уже выплачено через приложение: ${mny(paid)}. Остаток можно менять в любой момент.` : 'Платежи выбираются в быстром вводе: «На что» → «Платёж по долгу» → этот долг.'}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="db-save">Сохранить</button>
      ${id ? '<button class="btn danger block" style="margin-top:10px" data-act="db-del">Удалить долг</button>' : ''}`,
  });
  fn.debtId = id; return fn;
}


/* ---------- rules ---------- */
function autoCat(text, type) {
  const t = String(text || '').toLowerCase();
  for (const r of S.rules) {
    if (!r.kw || !t.includes(r.kw.toLowerCase())) continue;
    if (type === 'income') { if (r.incId && item('income', r.incId)) return { incId: r.incId }; continue; }
    if (!r.whereId && !r.whatId) continue;
    const whatId = item('what', r.whatId) ? r.whatId : 'what_other';
    const whereId = item('where', r.whereId) ? r.whereId : defaultWhere(whatId);
    return { whereId, whatId };
  }
  return type === 'income' ? { incId: 'inc_other' } : { whereId: 'where_other', whatId: 'what_other' };
}
const dimOpts = (d, sel, none) => `<option value="">${none}</option>` + S.dims[d].map(c => `<option value="${esc(c.id)}" ${sel === c.id ? 'selected' : ''}>${esc(c.icon + ' ' + c.name)}</option>`).join('');
function rulesSheet() {
  return {
    title: 'Правила для импорта',
    html: `<div class="hint">Если в описании операции есть слово — она получит это «Где» и «На что» (для доходов — источник). Сверху вниз, первое совпадение выигрывает. Без совпадений: расход → «Прочее / Прочее», доход → «Прочий доход». «На кого» при импорте всегда «Я» — потом можно поправить.</div>
      <div class="list">${S.rules.map(r => `<div class="rule" data-rule="${r.id}"><input class="input" data-r="kw" value="${esc(r.kw)}" placeholder="слово из описания">
        <select class="input" data-r="whereId">${dimOpts('where', r.whereId, '— Где: не задано —')}</select>
        <select class="input" data-r="whatId">${dimOpts('what', r.whatId, '— На что: не задано —')}</select>
        <select class="input" data-r="incId">${dimOpts('income', r.incId, '— Для доходов: не задано —')}</select>
        <button class="btn danger sm" data-act="rule-del" data-id="${r.id}" style="min-height:44px">Удалить</button></div>`).join('') || '<div class="li"><small>Правил нет</small></div>'}</div>
      <button class="btn primary block" style="margin-top:12px" data-act="rule-add">+ Правило</button>
      <button class="btn block" style="margin-top:8px" data-act="rule-apply">Применить к операциям «Прочее»</button>`,
  };
}
function histSheet(id) {
  const d = S.debts.find(x => x.id === id);
  return () => { const l = S.tx.filter(x => x.debtId === id).sort(cmpTx); return { title: 'Платежи: ' + d.name, html: l.length ? `<div class="list">${l.map(x => `<button class="li" data-act="edit" data-id="${x.id}"><span class="t"><b>${x.date.split('-').reverse().join('.')}</b><small>${esc(x.note || '')}</small></span><b>${mny(x.amount)}</b></button>`).join('')}</div>` : '<div class="empty">Платежей нет</div>' }; };
}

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
  // собственный экспорт «дата;сумма;на_кого;где;на_что;заметка» — читаем колонки напрямую, без правил
  if (header) {
    const hs = first.map(h => String(h).toLowerCase().trim());
    const ix = n => hs.indexOf(n);
    if (ix('на_кого') >= 0 && ix('где') >= 0 && ix('на_что') >= 0 && ix('дата') >= 0 && ix('сумма') >= 0) {
      imp.own = { date: ix('дата'), amount: ix('сумма'), who: ix('на_кого'), where: ix('где'), what: ix('на_что'), note: ix('заметка'), src: ix('источник') };
      imp.header = true;
    }
  }
}

/* пункты по имени: точное совпадение → без учёта регистра → без эмодзи в названии; иначе создаём */
const EMOJI_RE = /\p{Extended_Pictographic}|\uFE0F|\u200D/u;
const stripEmoji = s => String(s || '').replace(/(\p{Extended_Pictographic}|\uFE0F|\u200D|\p{Emoji_Modifier})/gu, '').replace(/\s+/g, ' ').trim();
function edgeEmoji(name) {
  const n = String(name || '').trim();
  const m = n.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)/u) || n.match(/(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic}|\p{Emoji_Modifier})*)$/u);
  return m ? m[1] : '';
}
function findNamed(dims, d, name) {
  const n = String(name || '').trim(); if (!n) return null;
  const arr = dims[d];
  return arr.find(x => x.name === n) || arr.find(x => x.name.toLowerCase() === n.toLowerCase())
    || (stripEmoji(n) ? arr.find(x => stripEmoji(x.name).toLowerCase() === stripEmoji(n).toLowerCase()) : null) || null;
}
const NEW_COLORS = COLORS;
function ownEnsure(dims, d, name, created) {
  const n = String(name || '').trim();
  if (!n || n === 'Без метки') return DIMS[d].fb;
  const f = findNamed(dims, d, n); if (f) return f.id;
  const it = mkItem(d + '_' + uid(), n, edgeEmoji(n) || { who: '🙂', where: '📍', what: '🏷️', income: '💰' }[d], NEW_COLORS[(dims[d].length * 3) % NEW_COLORS.length]);
  insertItem(dims, d, it); created.push(DIMS[d].title + ': ' + n);
  return it.id;
}
function ownItems() {
  const o = imp.own, dims = JSON.parse(JSON.stringify(S.dims)), created = [];
  const dupSet = new Set(S.tx.map(x => ownKey(x)));
  const items = []; let bad = 0, dup = 0;
  const cell = (r, i) => i >= 0 ? String(r[i] ?? '').replace(/\s+/g, ' ').trim() : '';
  imp.rows.slice(1).forEach(r => {
    const date = parseDateStr(r[o.date]), a = parseAmount(r[o.amount]);
    if (!date || !isFinite(a) || a === 0) { bad++; return; }
    const who = cell(r, o.who), where = cell(r, o.where), what = cell(r, o.what), note = cell(r, o.note).slice(0, 200);
    const amount = round2(Math.abs(a));
    let it;
    if (where === 'Между счетами') {
      const m = what.split('→').map(s => s.trim());
      const acc = (S.accounts.find(x => x.name === m[0]) || {}).id || 'main', to = (S.accounts.find(x => x.name === m[1]) || {}).id || 'main';
      it = { date, type: 'transfer', amount, acc, to, note, who, where, what };
    } else if (where === 'Доход' || (!who && a > 0)) {
      it = { date, type: 'income', amount, incId: ownEnsure(dims, 'income', what, created), note, who, where, what };
    } else {
      const sv = cell(r, o.src).toLowerCase(), src = /сплит|split/.test(sv) ? 'split' : /озон|ozon/.test(sv) ? 'ozon' : 'general';
      it = { date, type: 'expense', src, amount, whoId: who ? ownEnsure(dims, 'who', who, created) : (findNamed(dims, 'who', 'Я') || dims.who[0]).id, whereId: ownEnsure(dims, 'where', where, created), whatId: ownEnsure(dims, 'what', what, created), note, who, where, what };
    }
    const key = ownKey(it); it.dup = dupSet.has(key); if (it.dup) dup++;
    items.push(it);
  });
  return { items, bad, dup, created, dims };
}
function ownKey(x) {
  const nm = (d, id) => { const i = item(d, id); return i ? i.name : ''; };
  if (x.type === 'transfer') return `${x.date}|transfer|${x.amount}|${x.acc}|${x.to}|${(x.note || '').toLowerCase()}`;
  if (x.type === 'income') return `${x.date}|income|${x.amount}|${nm('income', x.incId)}|${(x.note || '').toLowerCase()}`;
  return `${x.date}|expense|${x.amount}|${nm('who', x.whoId)}|${nm('where', x.whereId)}|${nm('what', x.whatId)}|${(x.note || '').toLowerCase()}`;
}
function impItems() {
  if (imp.own) return ownItems();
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
    items.push(Object.assign({ date, type, amount, note, dup: isDup }, c));
  });
  return { items, bad, dup };
}
function importSheet() {
  if (!imp) return { title: 'Импорт CSV', html: `<div class="hint">Выбери файл выписки (.csv). Разделитель ; или , и кодировка UTF-8 / Windows-1251 определятся сами. Дальше — сопоставление колонок и предпросмотр: «Где» и «На что» подставятся по правилам.</div>
    <label class="btn primary block" style="margin-top:8px">Выбрать файл CSV<input type="file" accept=".csv,.txt,text/csv,text/plain" hidden data-change="imp-file"></label>
    <button class="btn block" style="margin-top:10px" data-act="m-rules">Правила для импорта →</button>` };
  if (imp.own) return ownImportSheet();
  const { items, bad, dup } = impItems();
  const colOpt = (sel, none) => (none ? `<option value="-1" ${sel < 0 ? 'selected' : ''}>— нет —</option>` : '') + Array.from({ length: imp.cols }, (_, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${i + 1}: ${esc((imp.rows[0][i] || '').slice(0, 24))}</option>`).join('');
  const use = items.filter(i => !(imp.skipDup && i.dup));
  const label = it => it.type === 'income' ? esc(nodeFor('income', it.incId).icon + ' ' + nodeFor('income', it.incId).name) : esc(nodeFor('where', it.whereId).name + ' → ' + nodeFor('what', it.whatId).icon + ' ' + nodeFor('what', it.whatId).name);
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
      <table class="pv"><tr><th>Дата</th><th>Описание → где → на что</th><th class="r">₽</th></tr>${use.slice(0, 12).map(i => `<tr><td>${i.date.slice(5).split('-').reverse().join('.')}</td><td>${esc(i.note.slice(0, 40))}<br><small>${label(i)}</small></td><td class="r ${i.type === 'income' ? 'pos' : ''}">${i.type === 'income' ? '+' : '−'}${nf.format(i.amount)}</td></tr>`).join('')}</table>${use.length > 12 ? `<small>…и ещё ${use.length - 12}</small>` : ''}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="imp-go" ${use.length ? '' : 'disabled'}>Импортировать ${use.length}</button>
      <button class="btn block" style="margin-top:8px" data-act="imp-reset">Другой файл</button>
      <button class="btn block" style="margin-top:8px" data-act="m-rules">Правила для импорта →</button>`,
  };
}

function ownImportSheet() {
  const { items, bad, dup, created } = ownItems();
  const use = items.filter(i => !(imp.skipDup && i.dup));
  const label = i => i.type === 'transfer' ? esc(i.what) : i.type === 'income' ? esc('Доход · ' + i.what) : esc([i.who || 'Я', i.where, i.what].filter(Boolean).join(' · '));
  return {
    title: 'Импорт CSV',
    html: `<div class="hint">${esc(imp.name)} · ${imp.enc} · это экспорт самого «Бюджета»: «На кого», «Где», «На что», источник дохода и заметка переносятся как есть.</div>
      ${created.length ? `<div class="hint">Будут созданы новые кнопки (${created.length}): ${esc(created.join(', '))}</div>` : ''}
      <label class="switch" style="display:flex;min-height:46px"><span>Пропускать дубликаты (${dup})</span><input type="checkbox" data-change="imp-dup" ${imp.skipDup ? 'checked' : ''} style="width:26px;height:26px;accent-color:#22b35e"></label>
      <div class="card" style="margin:8px 0 0;padding:10px"><b>К импорту: ${use.length}</b> <small>· не распознано строк: ${bad}</small>
      <table class="pv"><tr><th>Дата</th><th>На кого · где · на что</th><th class="r">₽</th></tr>${use.slice(0, 12).map(i => `<tr><td>${i.date.slice(5).split('-').reverse().join('.')}</td><td>${label(i)}${i.note ? '<br><small>' + esc(i.note.slice(0, 40)) + '</small>' : ''}</td><td class="r ${i.type === 'income' ? 'pos' : ''}">${i.type === 'income' ? '+' : i.type === 'transfer' ? '' : '−'}${nf.format(i.amount)}</td></tr>`).join('')}</table>${use.length > 12 ? `<small>…и ещё ${use.length - 12}</small>` : ''}</div>
      <button class="btn primary block" style="margin-top:14px" data-act="imp-go" ${use.length ? '' : 'disabled'}>Импортировать ${use.length}</button>
      <button class="btn block" style="margin-top:8px" data-act="imp-reset">Другой файл</button>`,
  };
}

/* ---------- export / backup ---------- */
function download(name, text, mime) {
  const blob = new Blob([text], { type: mime }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
function csvText() {
  const q = v => { v = String(v ?? ''); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const rows = [['дата', 'сумма', 'на_кого', 'где', 'на_что', 'заметка', 'источник']];
  [...S.tx].sort(cmpTx).forEach(x => {
    const date = x.date.split('-').reverse().join('.');
    let who = '', where = '', what = '', sum;
    if (x.type === 'expense') { who = nodeFor('who', x.whoId).name; where = nodeFor('where', x.whereId).name; what = nodeFor('what', x.whatId).name; sum = -x.amount; }
    else if (x.type === 'income') { what = nodeFor('income', x.incId).name; where = 'Доход'; sum = x.amount; }
    else { where = 'Между счетами'; what = `${account(x.acc).name} → ${account(x.to).name}`; sum = x.amount; }
    rows.push([date, String(sum).replace('.', ','), who, where, what, x.note || '', x.type === 'expense' && !isDebtTx(x) ? PAY_SRC[isCredit(x) ? x.paySource : 'general'] : '']);
  });
  return '\uFEFF' + rows.map(r => r.map(q).join(';')).join('\r\n');
}
function exportCSV() {
  download(`budget-${iso(new Date())}.csv`, csvText(), 'text/csv;charset=utf-8');
  toast(`Экспортировано: ${S.tx.length}`);
}
function exportJSON() {
  download(`budget-backup-${iso(new Date())}.json`, JSON.stringify({ app: 'budget-tracker', version: 3, exported: new Date().toISOString(), data: S }, null, 1), 'application/json');
  toast('Резервная копия скачана');
}
function restoreFromFile(file) {
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result), d = j && j.data ? j.data : j;
      if (!d || !Array.isArray(d.tx) || !(Array.isArray(d.cats) || d.dims)) throw new Error('это не копия «Бюджета»');
      if (!confirm(`Заменить текущие данные копией? В копии: ${d.tx.length} операций. Текущие данные будут потеряны.`)) return;
      try { localStorage.setItem('budget-tracker-backup-before-restore', JSON.stringify(S)); } catch (e) {}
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
  const pick = a => a[Math.floor(rnd() * a.length)];
  const now = new Date(), tx = [];
  const add = (date, who, where, what, amount, note = '', acc = 'vtb', debtId) => {
    const o = { id: uid() + tx.length, ts: tx.length, type: 'expense', date: iso(date), amount, whoId: who, whereId: 'where_' + where, whatId: 'what_' + what, acc, note };
    if (debtId) o.debtId = debtId; tx.push(o);
  };
  const inc = (date, incId, amount, note, acc = 'vtb') => tx.push({ id: uid() + tx.length, ts: tx.length, type: 'income', date: iso(date), amount, incId, acc, note });
  for (let k = 3; k >= 0; k--) {
    const first = new Date(now.getFullYear(), now.getMonth() - k, 1), last = k === 0 ? now.getDate() : new Date(now.getFullYear(), now.getMonth() - k + 1, 0).getDate();
    const D = d => new Date(first.getFullYear(), first.getMonth(), d);
    if (last >= 5) { inc(D(5), 'inc_salary', 92000, 'Зарплата'); add(D(5), 'who_sasha', 'bills', 'alimony', 28000, 'Алименты'); add(D(5), 'who_me', 'bills', 'internet', 700, 'Интернет'); }
    if (last >= 6) tx.push({ id: uid() + 'tr' + k, ts: 999, type: 'transfer', date: iso(D(6)), amount: 30000, acc: 'vtb', to: 'yandex', note: 'на накопительный' });
    if (last >= 20) inc(D(20), 'inc_salary', 68000, 'Аванс');
    if (last >= 3) add(D(3), 'who_me', 'bills', 'mts', 650, 'МТС');
    if (last >= 10) add(D(10), 'who_me', 'bills', 'debt', 4500, 'Платёж Ozon', 'vtb', 'd_ozon');
    if (last >= 12) add(D(12), 'who_me', 'bills', 'debt', 3000, 'Сплит', 'vtb', 'd_split');
    if (k === 0) add(D(Math.min(2, last)), 'who_kawa', 'world', 'parts', 70000, 'Глушитель');
    if (k === 2) add(D(Math.min(11, last)), 'who_kawa', 'world', 'clothes', 12000, 'Экипировка');
    add(D(Math.min(4, last)), 'who_kawa', 'market', 'parts', 2400, 'Масло для мотоцикла');
    add(D(Math.min(3, last)), 'who_garage', 'market', 'tools', 3200, 'Инструмент для гаража');
    add(D(Math.min(5, last)), 'who_home', 'market', 'appliances', ri(1800, 6500), 'Бытовая техника');
    if (last >= 14) { add(D(14), 'who_me', 'world', 'subs', 3000, 'Grok'); add(D(8), 'who_kawa', 'world', 'parts', 4500, 'FK Moto'); }
    if (last >= 22) inc(D(22), 'inc_other', 1900 + ri(0, 600), 'Проценты Яндекс', 'yandex');
    for (let d = 1; d <= last; d++) {
      if (rnd() < 0.85) add(D(d), 'who_me', 'shops', 'food', ri(300, 2200), 'Пятёрочка');
      if (rnd() < 0.5) add(D(d), 'who_me', 'cafe', 'coffee', ri(150, 360), 'Кофе');
      if (rnd() < 0.25) add(D(d), 'who_me', 'cafe', 'fast', ri(280, 520), 'Шаурма');
      if (rnd() < 0.14) add(D(d), 'who_me', 'market', pick(['daily', 'electronics', 'clothes', 'sport']), ri(600, 5500), 'Ozon');
      if (rnd() < 0.10) { const w = pick([['pharm', 'meds'], ['shops', 'gifts'], ['transfer', 'other'], ['shops', 'food']]); add(D(d), 'who_wife', w[0], w[1], ri(1500, 9000), ''); }
      if (rnd() < 0.08) add(D(d), rnd() < 0.55 ? 'who_artem' : 'who_sasha', pick(['transfer', 'shops']), pick(['other', 'gifts']), ri(500, 3500), '');
      if (rnd() < 0.06) { const w = pick([['pharm', 'meds'], ['shops', 'food'], ['transfer', 'other']]); add(D(d), 'who_family', w[0], w[1], ri(800, 4000), ''); }
      if (rnd() < 0.07) { const w = pick([['shops', 'stationery'], ['cafe', 'fast'], ['cafe', 'coffee']]); add(D(d), 'who_trip', w[0], w[1], ri(200, 1800), 'командировка'); }
      if (rnd() < 0.05) add(D(d), 'who_me', 'other', 'other', ri(300, 2500), '');
    }
  }
  S.tx = tx;
  const targets = { d_ozon: 28000, d_split: 16000 };
  S.debts.forEach(d => { d.initial = targets[d.id] + debtPaid(d.id) - debtCharged(d.id); });
  S.budgets = { 'where:where_shops': 28000, 'where:where_market': 15000, 'who:who_wife': 20000, 'where:where_bills': 32000 };
  ui.period = 'month'; ui.anchor = iso(new Date()); ui.f = { who: '', where: '', what: '' }; ui.order = ['who', 'where', 'what'];
  save();
}


/* ---------- events ---------- */
const val = id => ($(id) || {}).value;
const pickEmoji = (el, scope) => { document.querySelectorAll(scope + ' button').forEach(b => b.classList.toggle('on', b === el)); };
function act(a, el) {
  const id = el.dataset.id, d = el.dataset.d;
  switch (a) {
    case 'nav': { ui.screen = el.dataset.s; render(); window.scrollTo(0, 0); const m = $('#main'); if (m) { m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); } break; }
    case 'add': openQA(); break;
    case 'shift': shiftAnchor(+el.dataset.d, ui.period); render(); break;
    case 'rshift': shiftAnchor(+el.dataset.d, 'month'); render(); break;
    case 'rgo': ui.anchor = `${el.dataset.y}-${pad(+el.dataset.m + 1)}-01`; render(); break;
    case 'rtoggle': ui.repOpen[id] = !ui.repOpen[id]; render(); break;
    case 'dim-top': ui.order = [d, ...DIM_ORDER.filter(x => x !== d)]; ui.f = { who: '', where: '', what: '' }; ui.limit = 60; render(); break;
    case 'slice': { if (id === '_none') break; const dd = donutDim(); ui.f[dd] = ui.f[dd] === id ? '' : id; ui.limit = 60; render(); break; }
    case 'pill-who': ui.f.who = ui.f.who === id ? '' : id; ui.limit = 60; render(); break;
    case 'drill-up': { const p = ui.order.filter(x => ui.f[x]); if (p.length) ui.f[p[p.length - 1]] = ''; render(); break; }
    case 'more-tx': ui.limit += 60; render(); break;
    case 'edit': { const x = S.tx.find(t => t.id === id); if (x) openQA({ edit: x }); break; }
    case 'who-open': ui.whoView = id; ui.screen = 'who'; render(); window.scrollTo(0, 0); break;
    case 'who-back': ui.whoView = ''; render(); window.scrollTo(0, 0); break;
    /* quick add */
    case 'qa-close': closeQA(); break;
    case 'qa-type': if (qa.type !== el.dataset.t) { qa.type = el.dataset.t; if (qa.type === 'transfer') { qa.acc = null; setTransferDefaults(); } else if (qa.mode === 'new') qa.acc = null; updateQA(); } break;
    case 'key': qaKey(el.dataset.k); break;
    case 'qa-date': qa.date = el.dataset.v; updateQA(); break;
    case 'qa-who': qa.who = id; updateQA(); break;
    case 'qa-where': qa.where = qa.where === id ? null : id; updateQA(); break;
    case 'qa-what': {
      qa.what = id; const w = item('what', id);
      if (w && w.debt) { qa.debtId = qa.debtId && S.debts.some(x => x.id === qa.debtId) ? qa.debtId : (S.debts.length === 1 ? S.debts[0].id : null); updateQA(); break; }
      qa.debtId = null; qaSave(); break;
    }
    case 'qa-debt': qa.debtId = id; qaSave(); break;
    case 'qa-src': qa.src = PAY_SRC[el.dataset.v] ? el.dataset.v : 'general'; paintSrc(); break;
    case 'qa-back': qa.what = null; qa.debtId = null; updateQA(); break;
    case 'qa-inc': qa.inc = id; qaSave(); break;
    case 'qa-add': openMini(d); break;
    case 'mini-cancel': closeMini(); break;
    case 'mini-ok': miniCommit(); break;
    case 'mini-emoji': mini.icon = el.dataset.e; $('#md-icon').value = mini.icon; pickEmoji(el, '.mini-emojis'); break;
    case 'mini-color': mini.color = el.dataset.c; document.querySelectorAll('#mini .sw').forEach(b => b.classList.toggle('on', b === el)); break;
    case 'qa-from': qa.acc = id; if (qa.to === id) qa.to = (S.accounts.find(x => x.id !== id) || {}).id; updateQA(); break;
    case 'qa-to': qa.to = id; if (qa.acc === id) qa.acc = (S.accounts.find(x => x.id !== id) || {}).id; updateQA(); break;
    case 'qa-ok': qaSave(); break;
    case 'qa-del': if (confirm('Удалить операцию?')) { const x = S.tx.find(t => t.id === qa.id); S.tx = S.tx.filter(t => t.id !== qa.id); save(); closeQA(); if (sheetStack.length) refreshSheet(); render(); toast('Удалено', { label: 'Вернуть', fn: () => { if (x) { S.tx.push(x); save(); render(); } } }); } break;
    /* меню кнопки */
    case 'lp-cancel': closeLp(); break;
    case 'lp-back': lp.view = 'menu'; paintLp(); break;
    case 'lp-hide': {
      if (!lp) break; const d = lp.dim, it = item(d, lp.id); if (!it) { closeLp(); break; }
      const hide = !it.hidden;
      if (setHidden(d, lp.id, hide)) { closeLp(); refreshAfterLp(); toast(hide ? `Скрыто: ${it.icon} ${it.name}` : `Вернул: ${it.icon} ${it.name}`, hide ? { label: 'Вернуть', fn: () => { setHidden(d, it.id, false); refreshAfterLp(); } } : null); }
      break;
    }
    case 'lp-rename': lp.view = 'rename'; paintLp(); { const n = $('#lp-name'); if (n) n.focus(); } break;
    case 'lp-emoji': { $('#lp-icon').value = el.dataset.e; document.querySelectorAll('.lp-emojis button').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'lp-rename-save': {
      if (!lp) break; const it = item(lp.dim, lp.id), name = val('#lp-name').trim();
      if (!name) { toast('Введи название'); break; }
      it.name = name; it.hint = val('#lp-hint').trim(); it.icon = val('#lp-icon').trim() || it.icon;
      save(); closeLp(); refreshAfterLp(); toast('Сохранено'); break;
    }
    case 'lp-del': lp.view = 'del'; paintLp(); break;
    case 'lp-open-del': openLp(d, id, 'del'); break;
    case 'lp-del-confirm': {
      if (!lp) break; const d = lp.dim, it = item(d, lp.id); if (!it) { closeLp(); break; }
      const nm = `${it.icon} ${it.name}`, n = itemTxCount(d, lp.id);
      if (removeItem(d, lp.id)) { closeLp(); refreshAfterLp(); toast(`Удалено: ${nm}${n ? ` · ${n} → «${fbName(d)}»` : ''}`); }
      break;
    }
    case 'clean-slate': {
      const list = S.dims.who.filter(t => t.id !== 'who_me' && !t.hidden);
      if (!list.length) break;
      if (!confirm(`Скрыть все пункты «На кого», кроме «Я» (${list.length})? Ничего не удаляется — вернуть можно переключателями в «Кнопки».`)) break;
      const ids = list.map(t => t.id); ids.forEach(i => { item('who', i).hidden = true; });
      const me = item('who', 'who_me'); if (me) delete me.hidden;
      save(); refreshSheet(); render();
      toast(`Скрыто пунктов: ${ids.length}`, { label: 'Вернуть', fn: () => { ids.forEach(i => { const t = item('who', i); if (t) delete t.hidden; }); save(); if (sheetStack.length) refreshSheet(); render(); } });
      break;
    }
    /* sheets */
    case 'sheet-close': closeSheet(); break;
    case 'sheet-pop': popSheet(); break;
    case 'm-list': ui.listTab = DIMS[el.dataset.t] ? el.dataset.t : 'who'; openSheet(listsSheet); break;
    case 'lists-tab': ui.listTab = el.dataset.t; refreshSheet(); break;
    case 'item-edit': openSheet(itemSheet(d, Object.assign({}, item(d, id)))); break;
    case 'item-new': openSheet(itemSheet(d, null)); break;
    case 'item-up': moveItem(d, id, -1); refreshSheet(); break;
    case 'item-down': moveItem(d, id, 1); refreshSheet(); break;
    case 'te-emoji': { const te = teCurrent(); te.icon = el.dataset.e; $('#te-icon').value = te.icon; pickEmoji(el, '.emojis'); break; }
    case 'te-color': { const te = teCurrent(); te.color = el.dataset.c; $('#te-color').value = te.color; document.querySelectorAll('.sheet-body .sw').forEach(b => b.classList.toggle('on', b === el)); break; }
    case 'te-save': {
      const te = teCurrent(), dm = te.dim; te.name = val('#te-name').trim(); te.hint = val('#te-hint').trim(); te.icon = val('#te-icon').trim() || '🏷️'; te.color = validColor(te.color);
      if (!te.name) { toast('Введи название'); break; }
      const extra = {}; if (dm === 'what') extra.defWhere = val('#te-where') || ''; if (dm === 'what' || dm === 'income') { const ac = $('#te-acc'); if (ac) extra.acc = ac.value; }
      if (te.id) Object.assign(item(dm, te.id), { name: te.name, hint: te.hint, icon: te.icon, color: te.color }, extra);
      else insertItem(S.dims, dm, mkItem(dm + '_' + uid(), te.name, te.icon, te.color, Object.assign({ hint: te.hint }, extra)));
      save(); popSheet(); break;
    }
    case 'te-del': { const te = teCurrent(); if (te && te.id) openLp(te.dim, te.id, 'del'); break; }
    case 'amt-mode': S.settings.amountInput = el.dataset.v === 'pad' ? 'pad' : 'phone'; save(); render(); break;
    case 'm-accs': openSheet(accsSheet); break;
    case 'acc-open': openSheet(accSheet(id)); break;
    case 'rec-open': openSheet(recSheet(id)); break;
    case 'rec-neg': rec.confirmNeg = true; recUpdate(); break;
    case 'rec-cancel-neg': rec.confirmNeg = false; recUpdate(); break;
    case 'rec-zero': recMark(); save(); popSheet(); toast('Всё сходится'); break;
    case 'rec-save': {
      const d = recDiff(); if (!(d > 0)) break;
      const incId = recIsYandex(rec.accId) ? recEnsureInterest() : 'inc_other';
      S.tx.push({ id: uid(), ts: Date.now(), type: 'income', date: rec.date, amount: d, incId, acc: recTxAcc(rec.accId), note: 'Сверка остатка', reconcile: true });
      recMark(); save(); popSheet(); toast(`Записано: +${money(d)}`); break;
    }
    case 'rec-exp': {
      const d = recDiff(); if (!(d < 0) || !rec.confirmNeg) break;
      const me = (item('who', 'who_me') || S.dims.who[0] || {}).id;
      S.tx.push({ id: uid(), ts: Date.now(), type: 'expense', date: rec.date, amount: round2(-d), whoId: me, whereId: 'where_other', whatId: 'what_other', acc: recTxAcc(rec.accId), note: 'Сверка остатка', reconcile: true });
      recMark(); save(); popSheet(); toast(`Записана трата: ${money(-d)}`); break;
    }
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
    case 'rule-add': S.rules.push({ id: uid(), kw: '', whereId: 'where_other', whatId: 'what_other', incId: '' }); save(); refreshSheet(); break;
    case 'rule-del': S.rules = S.rules.filter(r => r.id !== id); save(); refreshSheet(); break;
    case 'rule-apply': {
      let n = 0; S.tx.forEach(x => {
        if (x.type === 'expense' && x.whatId === 'what_other' && x.note) { const c = autoCat(x.note, 'expense'); if (c.whatId !== 'what_other' || c.whereId !== x.whereId) { x.whatId = c.whatId; x.whereId = c.whereId; n++; } }
        else if (x.type === 'income' && x.incId === 'inc_other' && x.note) { const c = autoCat(x.note, 'income'); if (c.incId !== x.incId) { x.incId = c.incId; n++; } }
      });
      save(); toast(`Перекатегоризировано: ${n}`); break;
    }
    case 'm-import': imp = null; openSheet(importSheet); break;
    case 'imp-reset': imp = null; refreshSheet(); break;
    case 'imp-go': {
      const { items } = impItems(), use = items.filter(i => !(imp.skipDup && i.dup));
      if (imp.own) {
        const r = ownItems(); S.dims = r.dims;
        r.items.filter(i => !(imp.skipDup && i.dup)).forEach((i, k) => {
          const o = { id: uid() + k, ts: Date.now() + k, type: i.type, date: i.date, amount: i.amount, acc: i.type === 'transfer' ? i.acc : 'main', note: i.note };
          if (i.type === 'transfer') o.to = i.to;
          else if (i.type === 'income') o.incId = i.incId;
          else { o.whoId = i.whoId; o.whereId = i.whereId; o.whatId = i.whatId; o.paySource = 'general'; if (i.src && i.src !== 'general' && !isDebtTx(o)) { o.paySource = i.src; ensureSrcDebt(i.src); } }
          S.tx.push(o);
        });
      } else use.forEach((i, k) => {
        const o = { id: uid() + k, ts: Date.now() + k, type: i.type, date: i.date, amount: i.amount, acc: 'main', note: i.note };
        if (i.type === 'income') o.incId = i.incId; else { o.whoId = 'who_me'; o.whereId = i.whereId; o.whatId = i.whatId; o.paySource = 'general'; }
        S.tx.push(o);
      });
      if (use.length) { ui.period = 'month'; ui.anchor = use.map(i => i.date).sort().pop(); ui.f = { who: '', where: '', what: '' }; }
      save(); imp = null; closeSheet(); ui.screen = 'home'; render(); toast(`Импортировано: ${use.length}`); break;
    }
    case 'm-export': exportCSV(); break;
    case 'm-backup': exportJSON(); break;
    case 'm-restore': $('#restore-file').click(); break;
    case 'm-install': if (installEvt) { installEvt.prompt(); installEvt = null; render(); } break;
    case 'm-demo': if (confirm('Заменить ВСЕ данные демо-примером? Сначала сделай резервную копию, если там что-то важное.')) { loadDemo(); render(); toast('Демо-данные загружены'); } break;
    case 'm-wipe': if (confirm('Стереть ВСЕ операции и настройки? Это не откатить (резервная копия спасёт).')) { S = seedData(); save(); ui.f = { who: '', where: '', what: '' }; ui.whoView = ''; render(); toast('Всё очищено'); } break;
    case 'debt-pay': { const dd = S.debts.find(x => x.id === id); if (!dd) break; openQA({ type: 'expense', what: 'what_debt', where: 'where_bills', debtId: dd.id }); break; }
    case 'debt-edit': openSheet(debtSheet(id)); break;
    case 'debt-add': openSheet(debtSheet(null)); break;
    case 'debt-hist': openSheet(histSheet(id)); break;
    case 'db-save': {
      const f = sheetStack[sheetStack.length - 1], name = val('#db-name').trim();
      if (!name) { toast('Введи название'); break; }
      const icon = val('#db-icon').trim() || '🏦', restV = Math.max(0, parseAmount(val('#db-rest')) || 0);
      const cur = f.debtId ? S.debts.find(x => x.id === f.debtId) : null;
      if (cur) { cur.name = name; cur.icon = icon; cur.initial = round2(restV + debtPaid(cur.id) - debtCharged(cur.id)); }
      else S.debts.push({ id: 'd_' + uid(), name, icon, initial: restV });
      save(); popSheet(); break;
    }
    case 'db-del': {
      const f = sheetStack[sheetStack.length - 1], dd = S.debts.find(x => x.id === f.debtId); if (!dd) break;
      if (!confirm(`Удалить долг «${dd.name}»? Платежи останутся в операциях как обычные расходы.`)) break;
      const dsrc = srcOfDebt(dd.id);
      S.tx.forEach(x => { if (x.debtId === dd.id) delete x.debtId; if (dsrc && isCredit(x) && x.paySource === dsrc) x.paySource = 'general'; });
      S.debts = S.debts.filter(x => x.id !== dd.id); save(); popSheet(); break;
    }
  }
}
document.addEventListener('click', e => {
  if (lpSuppress) { lpSuppress = false; e.preventDefault(); e.stopPropagation(); return; }
  const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
  if (el.tagName === 'A') e.preventDefault();
  act(el.dataset.act, el, e);
});
document.addEventListener('change', e => {
  const el = e.target.closest('[data-change]'); if (!el) return;
  const v = el.value;
  switch (el.dataset.change) {
    case 'period': ui.period = v; ui.limit = 60; if (v === 'custom') { const r = rangeInfo(); ui.from = r.from; ui.to = r.to; } render(); break;
    case 'fdim': ui.f[el.dataset.d] = v; ui.limit = 60; render(); break;
    case 'from': ui.from = v; if (ui.to && v > ui.to) ui.to = v; render(); break;
    case 'to': ui.to = v; if (ui.from && v < ui.from) ui.from = v; render(); break;
    case 'qa-date': if (v) { qa.date = v; updateQA(); } break;
    case 'qa-acc': qa.acc = v || null; updateQA(); break;
    case 'te-color': { const te = teCurrent(); te.color = v; document.querySelectorAll('.sheet-body .sw').forEach(b => b.classList.remove('on')); break; }
    case 'acc-toggle': S.settings.showAccounts = el.checked; save(); render(); break;
    case 'item-vis': {
      const dd = el.dataset.d, iid = el.dataset.id;
      if (!setHidden(dd, iid, !el.checked)) { el.checked = true; break; }
      refreshSheet(); render(); break;
    }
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
  if (el.dataset.r === 'kw') r.kw = el.value.trim(); else r[el.dataset.r] = el.value;
  save();
});
document.addEventListener('change', e => { if (e.target.id === 'restore-file' && e.target.files[0]) { restoreFromFile(e.target.files[0]); e.target.value = ''; } });
document.addEventListener('input', e => { if (e.target.id === 'qa-note' && qa) qa.note = e.target.value; });
document.addEventListener('input', e => { if (e.target.id === 'rec-val' && rec) { rec.val = e.target.value; rec.confirmNeg = false; recUpdate(); } });
document.addEventListener('change', e => { if (e.target.id === 'rec-date' && rec && e.target.value) rec.date = e.target.value; });
document.addEventListener('keydown', e => {
  if (!qa) { if (e.key === 'Escape' && sheetStack.length) closeSheet(); return; }
  if (lp) {
    if (e.key === 'Escape') { if (lp.view === 'menu') closeLp(); else { lp.view = 'menu'; paintLp(); } }
    else if (e.key === 'Enter' && lp.view === 'rename' && e.target.tagName === 'INPUT') { e.preventDefault(); act('lp-rename-save', e.target); }
    return;
  }
  if (mini) { if (e.key === 'Escape') { closeMini(); } else if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); miniCommit(); } return; }
  if (e.key === 'Escape') { closeQA(); return; }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') { if (e.key === 'Enter' && (e.target.id === 'qa-note' || e.target.id === 'qa-amt')) { e.preventDefault(); e.target.blur(); } return; }
  if (/^[0-9]$/.test(e.key) || e.key === ',' || e.key === '.') qaKey(e.key);
  else if (e.key === 'Backspace') qaKey('del');
  else if (e.key === 'Enter') qaSave();
});
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (ui.screen === 'more') render(); });

/* ---------- init ---------- */
S = load();
const params = new URLSearchParams(location.search);
if (params.get('demo') === '1' && !S.tx.length) loadDemo();
if (params.get('screen')) ui.screen = params.get('screen') === 'tags' ? 'who' : params.get('screen');
render();
window.__budget = { get state() { return S; }, loadDemo, render, ui, migrate, seedData, usePhoneKb, openQA, parseAmtInput, formatAmtDisplay, csvText };
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW:', e));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();

/* «+» прячется при прокрутке вниз (не закрывает суммы), возвращается при прокрутке вверх и внизу страницы */
(() => {
  let lastY = window.scrollY, userT = 0;
  const mark = () => { userT = Date.now(); };
  ['touchstart', 'touchmove', 'wheel'].forEach(ev => window.addEventListener(ev, mark, { passive: true }));
  window.addEventListener('scroll', () => {
    const y = window.scrollY, dy = y - lastY;
    const atEnd = window.innerHeight + y >= document.documentElement.scrollHeight - 40;
    if (y < 120 || atEnd || dy < -6) document.body.classList.remove('fab-hide');
    else if (dy > 6 && Date.now() - userT < 1000) document.body.classList.add('fab-hide'); // только от жеста пальцем, не от перерисовки
    if (Math.abs(dy) > 6 || y < 120) lastY = y;
  }, { passive: true });
})();
