// Données de référence + calculs
export const CATS = {
  logement: { n: 'Logement', i: 'house', c: '#C9A227' },
  transport: { n: 'Transport', i: 'bus', c: '#3B6FD8' },
  courses: { n: 'Courses', i: 'cart', c: '#2E9D6A' },
  restaurants: { n: 'Restaurants', i: 'food', c: '#D9534F', weekly: true },
  shopping: { n: 'Shopping', i: 'bag', c: '#8E5BD8' },
  loisirs: { n: 'Loisirs', i: 'game', c: '#E58A2B' },
  sante: { n: 'Santé', i: 'pill', c: '#1FA5B8' },
  abonnements: { n: 'Abonnements', i: 'tv', c: '#6A5ACD' },
  frais: { n: 'Frais bancaires', i: 'bank', c: '#8A8F98' },
  interets: { n: 'Intérêts bancaires', i: 'percent', c: '#C2185B' },
  locaux: { n: 'Locaux', i: 'building', c: '#C9A227' },
  materiel: { n: 'Matériel', i: 'camera', c: '#2E9D6A' },
  marketing: { n: 'Pub & marketing', i: 'mega', c: '#E58A2B' },
  assurances: { n: 'Assurances', i: 'shield', c: '#1FA5B8' },
  autres: { n: 'Autres', i: 'box', c: '#A0897A' },
  revenu: { n: 'Revenu', i: 'in', c: '#2E7D4F' },
  reste: { n: 'Il te reste', i: 'piggy', c: '#8E9AAB' },
};

export const SPACE_CATS = {
  perso: ['logement', 'transport', 'courses', 'restaurants', 'shopping', 'loisirs', 'sante'],
  pro: ['locaux', 'materiel', 'transport', 'marketing', 'restaurants', 'assurances', 'autres'],
};

export const SUBS = {
  perso: [
    ['Netflix', '#E50914', 'N'], ['Spotify', '#1DB954', 'S'], ['Disney+', '#113CCF', 'D+'], ['Canal+', '#111111', 'C+'],
    ['Prime Video', '#00A8E1', 'P'], ['YouTube', '#FF0000', '▶'], ['Deezer', '#A238FF', 'Dz'], ['Apple', '#555555', ''],
    ['Basic-Fit', '#F28C00', 'BF'], ['Fitness Park', '#222222', 'FP'], ['Snapchat+', '#FFFC00', 'S+'], ['Duolingo', '#58CC02', 'Du'],
    ['Box internet', '#0063AF', 'Wi'], ['Forfait mobile', '#F16E00', 'Mo'], ['iCloud', '#3693F3', 'iC'], ['Assurance', '#1FA5B8', 'As'],
  ],
  pro: [
    ['Logiciels', '#6A5ACD', 'Lg'], ['Adobe', '#FA0F00', 'Ad'], ['Canva', '#00C4CC', 'Ca'], ['Google Workspace', '#4285F4', 'G'],
    ['Hébergement site', '#2E9D6A', 'Hb'], ['Comptable', '#C9A227', 'Cp'], ['Banque pro', '#7C5CE0', 'Bq'], ['Forfait mobile', '#F16E00', 'Mo'],
    ['Assurance RC Pro', '#1FA5B8', 'RC'], ['Stockage cloud', '#3693F3', 'Cl'], ['IA', '#D97757', 'IA'], ['Box internet', '#0063AF', 'Wi'],
  ],
};

// Habillage des cartes par banque (dégradés, pas de logos)
export const BANKS = [
  ['La Banque Postale', 'linear-gradient(135deg,#0b3c8c,#1d5fd1 55%,#f4c400 160%)'],
  ['Qonto', 'linear-gradient(135deg,#111,#2b2b2b 60%,#6b5cff 160%)'],
  ['Revolut', 'linear-gradient(135deg,#1a1d24,#4b5160 55%,#9aa3b5 140%)'],
  ['BoursoBank', 'linear-gradient(135deg,#1b2a7a,#3b4fd8 55%,#e8417c 150%)'],
  ['Société Générale', 'linear-gradient(135deg,#0f0f0f,#2a2a2a 50%,#e2001a 51%,#b30014)'],
  ['Crédit Agricole', 'linear-gradient(135deg,#0b5d3b,#1d8c5a 55%,#7ccf9d 150%)'],
  ["Caisse d'Épargne", 'linear-gradient(135deg,#b3001b,#e2172f 55%,#ff6b6b 150%)'],
  ['BNP Paribas', 'linear-gradient(135deg,#00563f,#00915a 60%,#5fd3a3 150%)'],
  ['LCL', 'linear-gradient(135deg,#0d1f5c,#1b3a9e 55%,#f3c300 170%)'],
  ['Crédit Mutuel', 'linear-gradient(135deg,#0a2a63,#1d4fb3 55%,#e60028 160%)'],
  ['CIC', 'linear-gradient(135deg,#0c2f6b,#1a5bbf 60%,#7fb2ff 150%)'],
  ['Banque Populaire', 'linear-gradient(135deg,#0a2c6b,#1b55c4 60%,#4ea0ff 150%)'],
  ['Hello bank!', 'linear-gradient(135deg,#00395d,#00a3e0 60%,#8de0ff 150%)'],
  ['Fortuneo', 'linear-gradient(135deg,#3a0d4f,#7e1e9c 55%,#e45bff 150%)'],
  ['N26', 'linear-gradient(135deg,#1e3d3b,#36a18b 60%,#a6f0dd 150%)'],
  ['Shine', 'linear-gradient(135deg,#1a1a2e,#3d3dbe 60%,#ffd23f 150%)'],
  ['Espèces', 'linear-gradient(135deg,#6b5a1e,#b39b3c 55%,#f0dc8c 150%)'],
  ['Autre', 'linear-gradient(135deg,#3a3f4b,#626a7d 60%,#b8c0d4 150%)'],
];
export const bankStyle = (b) => (BANKS.find((x) => x[0] === b) || BANKS[BANKS.length - 1])[1];

export const GOAL_THEMES = [
  ['voyage', 'Voyage', 'linear-gradient(170deg,#ffb36b 0%,#e8566c 45%,#3b2a5c 100%)'],
  ['maison', 'Maison', 'linear-gradient(170deg,#9fd8b9 0%,#3c8d6b 55%,#1d3d33 100%)'],
  ['voiture', 'Voiture', 'linear-gradient(170deg,#8fc6ff 0%,#3767c9 55%,#17254f 100%)'],
  ['securite', 'Épargne de sécurité', 'linear-gradient(170deg,#f4e2a1 0%,#c9a227 50%,#4a3b0c 100%)'],
  ['materiel', 'Matériel', 'linear-gradient(170deg,#d7c4ff 0%,#7c5ce0 55%,#2a1d5c 100%)'],
  ['fete', 'Fête / mariage', 'linear-gradient(170deg,#ffd0e1 0%,#e85a92 55%,#4f1734 100%)'],
];

// ---------- dates ----------
export const pad = (n) => String(n).padStart(2, '0');
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const curYm = () => today().slice(0, 7);
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
export const monthsBetween = (a, b) => { const [y1, m1] = a.split('-').map(Number); const [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
const MN = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const MNL = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const ymLabel = (ym, long) => { const [y, m] = ym.split('-').map(Number); return long ? `${MNL[m - 1]} ${y}` : `${MN[m - 1].replace('.', '')} ${y}`; };
export const ymShort = (ym) => { const [y, m] = ym.split('-').map(Number); return `${MNL[m - 1][0].toUpperCase() + MNL[m - 1].slice(1, 3)} ${y}`; };
export const daysIn = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const dateLabel = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${dd} ${MN[m - 1]} ${y}`; };

// ---------- argent ----------
const F2 = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const F0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
export const eur = (n) => `${(Math.abs(Math.round(n * 100) / 100 - Math.round(n)) > 0.001 ? F2 : F0).format(n)} €`;
export const eur0 = (n) => `${F0.format(Math.round(n))} €`;
export const uid = () => crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14);

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- modèle ----------
export function newSpace(kind) {
  return {
    kind, onboarded: false, created: curYm(),
    incomes: [], subs: [], budgets: {}, weekly: {}, accounts: [], tx: [], goals: [], recDone: [],
  };
}
export function newRoot() {
  return { v: 1, current: 'perso', settings: { autolock: 3 }, spaces: { perso: newSpace('perso'), pro: newSpace('pro') } };
}

export const incDays = (r, ym) => r.kind === 'ponct' ? (r.date && r.date.slice(0, 7) === ym ? [+r.date.slice(8, 10)] : []) : (r.end && ym > r.end.slice(0, 7) ? [] : [Math.min(+r.day || 1, daysIn(ym))]);
export const incomeTotal = (sp) => sp.incomes.filter((b) => b.kind !== 'ponct').reduce((a, b) => a + (+b.amount || 0), 0);
export const incAmt = (r, ym) => (r.amounts && r.amounts[ym] != null ? +r.amounts[ym] : +r.amount || 0);
export const incomeOfMonth = (sp, ym) => sp.incomes.reduce((a, r) => a + incDays(r, ym).length * incAmt(r, ym), 0);
export const subsTotal = (sp) => sp.subs.filter((b) => !b.end || b.end >= today()).reduce((a, b) => a + subMonthly(b), 0);
export const subsOfMonth = (sp, ym) => sp.subs.reduce((a, r) => a + subDays(r, ym).length * (+r.amount || 0), 0);
export const plannedByCat = (sp, ym) => {
  const o = {};
  for (const c of SPACE_CATS[sp.kind]) if (+sp.budgets[c]) o[c] = +sp.budgets[c];
  const s = ym ? subsOfMonth(sp, ym) : subsTotal(sp); if (s) o.abonnements = s;
  return o;
};
export const plannedTotal = (sp, ym) => Object.values(plannedByCat(sp, ym)).reduce((a, b) => a + b, 0);

export const txOfMonth = (sp, ym) => sp.tx.filter((t) => t.date.startsWith(ym));
export function realByCat(sp, ym) {
  const o = {};
  for (const t of txOfMonth(sp, ym)) if (t.amount < 0) o[t.cat] = (o[t.cat] || 0) - t.amount;
  return o;
}
export const realIncome = (sp, ym) => txOfMonth(sp, ym).filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
export const realExpense = (sp, ym) => txOfMonth(sp, ym).filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0);

// génère automatiquement les revenus / abonnements récurrents
// Jours de prélèvement d'un abonnement dans un mois (mensuel, hebdo, trimestriel, annuel, fin d'engagement)
export function subDays(r, ym) {
  const last = daysIn(ym);
  if (r.start && ym < r.start.slice(0, 7)) return [];
  if (r.end && ym > r.end.slice(0, 7)) return [];
  const freq = r.freq || 'mensuel';
  if (freq === 'ponctuel') return r.date && r.date.slice(0, 7) === ym ? [+r.date.slice(8, 10)] : [];
  let days = [];
  if (freq === 'hebdo') {
    const [y, m] = ym.split('-').map(Number); const wd = +(r.wday ?? 1);
    for (let dd = 1; dd <= last; dd++) if (new Date(y, m - 1, dd).getDay() === wd) days.push(dd);
  } else {
    const mo = +ym.slice(5, 7); const ref = +(r.month || 1);
    if (freq === 'annuel' && mo !== ref) return [];
    if (freq === 'trimestriel' && ((mo - ref) % 3 + 3) % 3 !== 0) return [];
    days = [Math.min(+r.day || 1, last)];
  }
  return days.filter((dd) => (!r.start || `${ym}-${pad(dd)}` >= r.start) && (!r.end || `${ym}-${pad(dd)}` <= r.end));
}
export const subMonthly = (r) => { const a = +r.amount || 0; return { hebdo: (a * 52) / 12, trimestriel: a / 3, annuel: a / 12, ponctuel: 0 }[r.freq] ?? a; };

export function applyRecurring(sp) {
  if (!sp.onboarded) return false;
  const done = new Set(sp.recDone);
  const t = today(); const cym = curYm(); const dayNow = +t.slice(8);
  let changed = false;
  let ym = sp.created;
  while (monthsBetween(ym, cym) >= 0) {
    const last = daysIn(ym);
    const items = [
      ...sp.incomes.map((r) => ({ r, sign: 1, cat: 'revenu', days: incDays(r, ym), inc: true })),
      ...sp.subs.map((r) => ({ r, sign: -1, cat: 'abonnements', days: subDays(r, ym) })),
    ];
    for (const { r, sign, cat, days, inc } of items) for (const day of days) {
      const amt = inc ? incAmt(r, ym) : +r.amount || 0;
      if (inc && !amt) continue; // revenu variable pas encore saisi pour ce mois
      if (ym === cym && day > dayNow) continue;
      const key = days.length > 1 ? `${r.id}-${ym}-${day}` : `${r.id}-${ym}`;
      if (done.has(key)) continue;
      done.add(key);
      sp.tx.push({ id: uid(), date: `${ym}-${pad(day)}`, label: r.name, amount: sign * Math.abs(amt), cat, recId: r.id, accountId: r.accountId || sp.accounts[0]?.id || null, rec: true });
      changed = true;
    }
    ym = addMonths(ym, 1);
  }
  sp.recDone = [...done];
  return changed;
}

export function goalCalc(g) {
  const left = Math.max(0, g.target - g.saved);
  const months = Math.max(1, monthsBetween(curYm(), g.deadline));
  const monthly = Math.ceil(left / months);
  const pct = g.target ? Math.min(100, Math.round((g.saved / g.target) * 100)) : 0;
  return { left, months, monthly, pct, done: left <= 0 };
}

export function tips(sp, ym) {
  const out = [];
  const plan = plannedByCat(sp, ym); const real = realByCat(sp, ym);
  for (const [c, v] of Object.entries(plan)) {
    if ((real[c] || 0) > v) out.push(`Tu as dépassé ton budget ${CATS[c].n} de ${eur0(real[c] - v)} ce mois-ci.`);
  }
  const fees = sp.tx.filter((t) => t.cat === 'frais' && t.date.slice(0, 4) === ym.slice(0, 4)).reduce((a, t) => a - t.amount, 0);
  if (fees > 0) out.push(`Tu as payé ${eur(fees)} de frais bancaires cette année. Une banque en ligne pourrait te faire économiser une bonne partie.`);
  const s = subsTotal(sp);
  if (s > 0) out.push(`Tes abonnements te coûtent ${eur0(s)} par mois, soit ${eur0(s * 12)} par an. Résilier un seul abonnement de 10 € = 120 € d'économie par an.`);
  const inc = incomeTotal(sp);
  if (inc && plannedTotal(sp) / inc > 0.9) out.push(`Ton budget prévu utilise plus de 90 % de tes revenus. Vise au moins 10 % d'épargne.`);
  const resto = real.restaurants || 0;
  if (resto > 150) out.push(`Restaurants et livraisons : ${eur0(resto)} ce mois. Cuisiner 2 fois de plus par semaine peut faire économiser environ ${eur0(resto * 0.3)}.`);
  if (!out.length) out.push('Bravo, tout est sous contrôle ce mois-ci ! Continue comme ça.');
  return out;
}
