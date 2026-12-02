import '@fontsource-variable/nunito';
import './style.css';
import * as V from './vault.js';
import { icon, PICKER } from './icons.js';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import {
  CATS, SPACE_CATS, SUBS, BANKS, GOAL_THEMES, bankStyle, today, curYm, addMonths, monthsBetween, ymLabel, ymShort,
  daysIn, dateLabel, eur, eur0, uid, esc, newRoot, incomeTotal, subsTotal, plannedByCat, plannedTotal, txOfMonth,
  realByCat, realIncome, realExpense, applyRecurring, goalCalc, tips, pad, subDays, subMonthly, incomeOfMonth, incAmt,
} from './data.js';

const app = document.getElementById('app');
const APP_VERSION = '1.6.7';

// ===== catégories personnalisées et pictogrammes =====
const MS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
const mShort = (m) => MS[+m.slice(5, 7) - 1];
const BASE_CATS = JSON.parse(JSON.stringify(CATS));
const BASE_SPACE = JSON.parse(JSON.stringify(SPACE_CATS));
const COLORS = ['#2E9D6A', '#3B6FD8', '#D9534F', '#8E5BD8', '#E58A2B', '#C9A227', '#1FA5B8', '#C2185B', '#6A5ACD', '#795548', '#455A64', '#00897B'];
function syncCats() {
  for (const k of Object.keys(CATS)) if (!BASE_CATS[k]) delete CATS[k];
  for (const [k, v] of Object.entries(BASE_CATS)) CATS[k] = { ...v };
  for (const k of Object.keys(SPACE_CATS)) SPACE_CATS[k] = [...BASE_SPACE[k]];
  if (!S) return;
  S.cats = S.cats || []; S.catIcons = S.catIcons || {};
  for (const c of S.cats) { CATS[c.key] = { n: c.n, i: c.i, c: c.c, custom: true }; if (SPACE_CATS[c.space] && !SPACE_CATS[c.space].includes(c.key)) SPACE_CATS[c.space].push(c.key); }
  for (const [k, ic] of Object.entries(S.catIcons)) if (CATS[k]) { CATS[k].i = ic.i || CATS[k].i; CATS[k].c = ic.c || CATS[k].c; }
}
let S = null; // données déchiffrées
const ui = {
  screen: V.hasVault() ? 'unlock' : 'create', pin: '', pin1: '', msg: '',
  tab: 'patrimoine', subYm: curYm(), subDay: null, sPer: 'mois', sYm: curYm(), sYear: new Date().getFullYear(), ym: curYm(), bsub: 'budget', rView: 'mois', rYear: new Date().getFullYear(), rSel: null, rList: 'out', mode: 'reel', modal: null, ob: { i: 0, edit: null },
  hide: false, q: '', acc: 'all', calDay: null,
};

const sp = () => S.spaces[S.current];
let saveT = null;
const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => V.save(S), 250); };
const commit = () => { if (S) for (const k of Object.keys(S.spaces)) applyRecurring(S.spaces[k]); persist(); render(); if (S) scheduleNotifs(); };
const toast = (m) => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); };

// ============ composants graphiques ============
function ring(segs, total, { size = 180, sw = 16, track = '#ECE6DA', center = '', gap = 0.012 } = {}) {
  const r = (size - sw) / 2, C = 2 * Math.PI * r;
  let off = 0, arcs = '';
  const sum = total || segs.reduce((a, s) => a + s.v, 0) || 1;
  for (const s of segs) {
    if (s.v <= 0) continue;
    const len = Math.max(0, (s.v / sum) * C - (segs.length > 1 ? gap * C : 0));
    arcs += `<circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${s.c}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${len} ${C}" stroke-dashoffset="${-off}" />`;
    off += (s.v / sum) * C;
  }
  return `<div class="ring" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg)"><circle r="${r}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${track}" stroke-width="${sw}"/>${arcs}</svg><div class="ring-c">${center}</div></div>`;
}
const catIcon = (c, size = 38) => { const k = CATS[c] || CATS.autres; return `<span class="ci" style="--c:${k.c};width:${size}px;height:${size}px">${icon(k.i, size * 0.5)}</span>`; };

// Solde réel = solde de départ + opérations liées à la carte depuis son ajout
function accBalance(s, a) {
  const since = a.since || '0000-00-00';
  return Math.round(((+a.balance || 0) + s.tx.reduce((t, x) => t + (x.accountId === a.id && (x.at || x.date) >= since ? x.amount : 0), 0)) * 100) / 100;
}
function linkedSum(s, a) { const since = a.since || '0000-00-00'; return s.tx.reduce((t, x) => t + (x.accountId === a.id && (x.at || x.date) >= since ? x.amount : 0), 0); }

// Camembert des dépenses (une couleur par catégorie)
function pieChart(s, ym, size = 220, byIn = null, totLabel = 'Total dépensé') {
  const by = byIn || realByCat(s, ym);
  const items = Object.entries(by).filter(([c, v]) => c !== 'revenu' && v > 0).sort((a, b) => b[1] - a[1]);
  const total = items.reduce((a, [, v]) => a + v, 0);
  if (!total) return `<p class="empty center-t">Aucune dépense ce mois-ci pour l'instant.</p>`;
  const r = size / 2, cx = r, cy = r;
  let a0 = -Math.PI / 2, slices = '', labels = '';
  for (const [c, v] of items) {
    const ang = (v / total) * 2 * Math.PI, a1 = a0 + ang;
    const col = CATS[c].c;
    if (items.length === 1) slices += `<circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="${col}" stroke="#fffdf8" stroke-width="3"/>`;
    else {
      const x0 = cx + (r - 2) * Math.cos(a0), y0 = cy + (r - 2) * Math.sin(a0), x1 = cx + (r - 2) * Math.cos(a1), y1 = cy + (r - 2) * Math.sin(a1);
      slices += `<path d="M${cx},${cy} L${x0},${y0} A${r - 2},${r - 2} 0 ${ang > Math.PI ? 1 : 0} 1 ${x1},${y1} Z" fill="${col}" stroke="#fffdf8" stroke-width="3" stroke-linejoin="round"/>`;
    }
    const pct = Math.round((v / total) * 100);
    if (pct >= 6) { const m = a0 + ang / 2, lr = items.length === 1 ? 0 : r * 0.62; labels += `<text x="${cx + lr * Math.cos(m)}" y="${cy + lr * Math.sin(m) + 5}" text-anchor="middle" class="pie-l">${pct}%</text>`; }
    a0 = a1;
  }
  const legend = items.map(([c, v]) => `<div class="pl-row"><span class="pl-dot" style="background:${CATS[c].c}"></span>${catIcon(c, 30)}<b class="grow">${CATS[c].n}</b><span class="pl-pct">${Math.round((v / total) * 100)} %</span><b>${eur0(v)}</b></div>`).join('');
  return `<div class="pie"><svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${slices}${labels}</svg></div><div class="pl">${legend}<div class="pl-row tot"><b class="grow">${totLabel}</b><b>${eur0(total)}</b></div></div>`;
}

function bankCard(a, i) {
  return `<button class="bcard" data-a="editAcc" data-id="${a.id}" style="background:${bankStyle(a.bank)};animation-delay:${i * 60}ms">
    <div class="bc-top"><span class="bc-bank">${esc(a.bank === 'Autre' ? a.name : a.bank)}</span></div>
    <div class="bc-chip"></div>
    <div class="bc-bot"><span class="bc-bal">${ui.hide ? '••••' : eur(accBalance(sp(), a))}</span><span class="bc-net">${esc(a.name && a.bank !== 'Autre' ? a.name : 'VISA')}</span></div>
    <div class="bc-shine"></div></button>`;
}

function sankey(income, flows, w = 340) {
  const items = flows.filter((f) => f.v > 0);
  const total = Math.max(income, items.reduce((a, f) => a + f.v, 0)) || 1;
  const gapR = 6, minH = 16;
  const raw = items.map((f) => (f.v / total) * Math.max(200, items.length * 30));
  const hs = raw.map((h) => Math.max(minH, h));
  const H = hs.reduce((a, b) => a + b, 0) + gapR * Math.max(0, items.length - 1);
  const lh = (income / total) * Math.min(H, Math.max(200, items.length * 30));
  let ly = (H - lh) / 2, ry = 0, paths = '', labels = '';
  const lx = 70, rx = w - 120;
  items.forEach((f, i) => {
    const h = hs[i]; const lhh = (f.v / total) * lh;
    paths += `<path d="M${lx},${ly} C${(lx + rx) / 2},${ly} ${(lx + rx) / 2},${ry} ${rx},${ry} L${rx},${ry + h} C${(lx + rx) / 2},${ry + h} ${(lx + rx) / 2},${ly + lhh} ${lx},${ly + lhh} Z" fill="${f.c}" opacity=".28"/>`;
    paths += `<rect x="${rx}" y="${ry}" width="8" height="${h}" rx="3" fill="${f.c}"/>`;
    labels += `<text x="${rx + 14}" y="${ry + h / 2 + 4}" class="sk-l">${esc(f.n)} <tspan class="sk-v">${eur0(f.v)}</tspan></text>`;
    ly += lhh; ry += h + gapR;
  });
  return `<svg viewBox="0 0 ${w} ${H}" class="sankey"><rect x="${lx - 10}" y="${(H - lh) / 2}" width="10" height="${lh}" rx="4" fill="#2E7D4F"/>
    <text x="${lx - 16}" y="${H / 2 - 4}" text-anchor="end" class="sk-l">Revenus</text><text x="${lx - 16}" y="${H / 2 + 12}" text-anchor="end" class="sk-v">${eur0(income)}</text>${paths}${labels}</svg>`;
}

// ============ écran PIN ============
function pinView() {
  const title = { create: 'Crée ton code PIN', confirm: 'Confirme ton code PIN', unlock: 'Entre ton code PIN' }[ui.screen];
  const ls = V.lockState();
  const wait = ls.until > Date.now() ? Math.ceil((ls.until - Date.now()) / 1000) : 0;
  const dots = Array.from({ length: 6 }, (_, i) => `<span class="dot ${i < ui.pin.length ? 'on' : ''}"></span>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];
  return `<div class="lock">
    <div class="lock-logo">${icon('piggy', 44, 1.8)}</div>
    <h1 class="brand">OL Budget</h1>
    <p class="lock-t">${title}</p>
    <p class="lock-s">${ui.screen === 'create' ? '6 chiffres. Il protège et chiffre toutes tes données sur cet appareil.' : ui.screen === 'unlock' ? 'Tes données sont chiffrées sur cet appareil.' : 'Tape-le une seconde fois.'}</p>
    <div class="dots ${ui.msg ? 'shake' : ''}">${dots}</div>
    <p class="lock-err">${wait ? `Trop d'essais. Réessaie dans ${wait} s.` : esc(ui.msg)}</p>
    <div class="pad">${keys.map((k) => k === '' ? '<span></span>' : `<button class="key" data-a="pin" data-k="${k}" ${wait ? 'disabled' : ''}>${k === 'del' ? icon('del', 24) : k}</button>`).join('')}</div>
    ${ui.screen === 'create' ? `<button class="recov" data-a="noPinStart">${icon('eyeoff', 16)} Utiliser sans code PIN</button>` : ''}
    ${ui.screen === 'unlock' ? `<label class="recov">${icon('upload', 16)} Récupérer une sauvegarde (ex : depuis le téléphone)<input type="file" accept=".olb,.json,application/octet-stream,*/*" data-in="restoreLock" hidden></label>
    ${V.prevKeys().length ? `<button class="link" data-a="prevVault">Revenir aux anciennes données de cet appareil</button>` : ''}
    <button class="link" data-a="forgot">Code oublié ?</button>` : ''}
    <p class="ver">Version ${APP_VERSION}</p>
  </div>`;
}

async function pinKey(k) {
  if (k === 'del') { ui.pin = ui.pin.slice(0, -1); ui.msg = ''; return render(); }
  if (ui.pin.length >= 6) return;
  ui.pin += k; ui.msg = '';
  render();
  if (ui.pin.length < 6) return;
  const pin = ui.pin;
  if (ui.screen === 'create') { ui.pin1 = pin; ui.pin = ''; ui.screen = 'confirm'; return render(); }
  if (ui.screen === 'confirm') {
    if (pin !== ui.pin1) { ui.pin = ''; ui.pin1 = ''; ui.screen = 'create'; ui.msg = 'Les codes ne correspondent pas'; return render(); }
    S = newRoot();
    await V.createVault(pin, S);
    V.resetFails();
    ui.pin = ''; ui.pin1 = ''; ui.screen = 'app';
    return render();
  }
  if (ui.screen === 'unlock') {
    if (V.lockState().until > Date.now()) { ui.pin = ''; return render(); }
    app.classList.add('busy');
    let data = null;
    try { data = await V.unlock(pin); } catch (err) { app.classList.remove('busy'); ui.pin = ''; ui.msg = 'Erreur de lecture des données : ' + (err.message || err); return render(); }
    app.classList.remove('busy');
    ui.pin = '';
    if (!data) { const s = V.registerFail(); ui.msg = s.fails >= 5 ? '' : `Code incorrect (${5 - s.fails} essai${5 - s.fails > 1 ? 's' : ''} restant${5 - s.fails > 1 ? 's' : ''})`; render(); if (s.until) tick(); return; }
    enterApp(data);
  }
}
function enterApp(data) {
    V.resetFails();
    S = data;
    S.settings = S.settings || { autolock: 3 }; S.spaces = S.spaces || {};
    try {
    let ch = false;
    for (const k of Object.keys(S.spaces)) for (const a of S.spaces[k].accounts) if (!a.since) { a.since = today(); ch = true; }
    for (const k of Object.keys(S.spaces)) ch = applyRecurring(S.spaces[k]) || ch;
    if (ch) persist();
    syncCats();
    } catch (err) { console.error(err); toast('Données ouvertes (une petite erreur a été ignorée)'); }
    ui.screen = 'app'; ui.tab = 'patrimoine'; ui.ym = curYm();
    if (S.settings.notif === undefined) { askNotifPermission().then((ok) => { S.settings.notif = ok; persist(); scheduleNotifs(); }); } else scheduleNotifs();
    render();
}
// ===== Mode sans code PIN : clé aléatoire gardée sur l'appareil =====
const NOPIN = 'olb.nopin';
const noPin = () => !!localStorage.getItem(NOPIN);
const randomSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
async function autoOpen() {
  if (!noPin() || !V.hasVault()) return false;
  const data = await V.unlock(localStorage.getItem(NOPIN));
  if (!data) return false;
  enterApp(data); return true;
}
async function startWithoutPin() {
  const sec = randomSecret(); localStorage.setItem(NOPIN, sec);
  S = newRoot(); await V.createVault(sec, S); V.resetFails();
  ui.pin = ''; ui.pin1 = ''; ui.screen = 'app'; render();
}
let tickT = null;
function tick() { clearTimeout(tickT); tickT = setTimeout(() => { if (ui.screen === 'unlock') { render(); if (V.lockState().until > Date.now()) tick(); } }, 1000); }

// ============ onboarding ============
const obSteps = () => ['income', 'subs', ...SPACE_CATS[sp().kind], 'done'];
function obView() {
  const s = sp(), steps = obSteps(), step = steps[ui.ob.i];
  const inc = incomeTotal(s);
  const plan = plannedByCat(s);
  const used = Object.values(plan).reduce((a, b) => a + b, 0);
  const segs = Object.entries(plan).map(([c, v]) => ({ v, c: CATS[c].c }));
  const rest = inc - used;
  const head = `<div class="ob-head">
    <button class="ib" data-a="obBack" ${ui.ob.i === 0 ? 'style="visibility:hidden"' : ''}>${icon('left', 22)}</button>
    <div class="ob-steps">${steps.slice(0, -1).map((st, i) => {
      const c = st === 'income' ? { c: '#2E7D4F', i: 'wallet' } : st === 'subs' ? CATS.abonnements : CATS[st];
      const amt = st === 'income' ? inc : st === 'subs' ? subsTotal(s) : +s.budgets[st] || 0;
      return `<button class="obs ${i === ui.ob.i ? 'cur' : ''} ${i < ui.ob.i ? 'done' : ''}" data-a="obGo" data-i="${i}" style="--c:${c.c}">${icon(c.i, 16)}<small>${i < ui.ob.i && amt ? eur0(amt) : ''}</small></button>`;
    }).join('')}</div></div>`;
  const spaceTag = `<div class="sw ob-sw"><button class="${S.current === 'perso' ? 'on' : ''}" data-a="space" data-s="perso">${icon('user', 15)} Budget Perso</button><button class="${S.current === 'pro' ? 'on' : ''}" data-a="space" data-s="pro">${icon('pro', 15)} Budget Pro</button></div>`;

  if (step === 'income') {
    const r = s.incomes[0] || { amount: '', day: 1 };
    return `<div class="ob">${head}${spaceTag}
      <div class="ob-hero">${ring([{ v: 1, c: '#2E7D4F' }], 1, { size: 200, sw: 18, center: `<div class="ob-ic" style="--c:#2E7D4F">${icon('wallet', 26)}</div><b class="big">${inc ? eur0(inc) : '0 €'}</b><small>par mois</small>` })}</div>
      <div class="card ob-card"><div class="row"><span class="ci" style="--c:#2E7D4F">${icon('wallet', 20)}</span><div><b>${s.kind === 'pro' ? "Chiffre d'affaires mensuel" : 'Tes revenus mensuels'}</b><small>Salaire, aides, autres revenus</small></div></div>
        <label class="bigin"><input data-in="obIncome" inputmode="decimal" placeholder="0" value="${esc(r.amount)}" autofocus><span>€</span></label>
        <label class="mini">Versé le <select data-in="obIncomeDay">${Array.from({ length: 31 }, (_, i) => `<option ${+r.day === i + 1 ? 'selected' : ''}>${i + 1}</option>`).join('')}</select> du mois</label>
      </div>
      <p class="hint">Tu pourras modifier ce montant plus tard</p>
      <button class="btn primary wide" data-a="obNext" ${inc > 0 ? '' : 'disabled'}>Continuer</button></div>`;
  }
  const restRing = ring(segs, Math.max(inc, used), { size: 170, sw: 14, center: `<b class="big ${rest < 0 ? 'neg' : ''}">${eur0(rest)}</b><small>restant</small>` });
  if (step === 'subs') {
    const list = SUBS[s.kind];
    const edit = ui.ob.edit && s.subs.find((x) => x.name === ui.ob.edit);
    return `<div class="ob">${head}${spaceTag}<div class="ob-hero">${restRing}</div>
      <div class="card ob-card">
        ${edit ? `<div class="row"><span class="ci" style="--c:${list.find((l) => l[0] === edit.name)?.[1] || '#6A5ACD'}">${icon('tv', 20)}</span><div><b>${esc(edit.name)}</b><small>Montant mensuel</small></div><button class="chip" data-a="obSubDone">OK</button></div>
          <label class="bigin sm"><input data-in="obSubAmt" inputmode="decimal" placeholder="0" value="${esc(edit.amount || '')}" autofocus><span>€</span></label>`
          : `<div class="row"><span class="ci" style="--c:#6A5ACD">${icon('tv', 20)}</span><div><b>Abonnements</b><small>Touche ceux que tu paies</small></div><button class="chip" data-a="obNext">Passer</button></div>`}
        <div class="subgrid">${list.map(([n, c, l]) => {
          const on = s.subs.find((x) => x.name === n);
          return `<button class="sub ${on ? 'on' : ''} ${ui.ob.edit === n ? 'cur' : ''}" data-a="obSub" data-n="${esc(n)}"><span class="sublogo" style="background:${c}">${esc(l) || icon('spark', 16)}</span><span>${esc(n)}</span>${on && on.amount ? `<em>${eur(+on.amount)}</em>` : ''}</button>`;
        }).join('')}<button class="sub" data-a="obSubCustom"><span class="sublogo" style="background:#ddd;color:#555">${icon('plus', 16)}</span><span>Autre</span></button></div>
      </div>
      <button class="btn primary wide" data-a="obNext">Continuer</button></div>`;
  }
  if (step === 'done') {
    const pct = inc ? Math.round(((inc - used) / inc) * 100) : 0;
    return `<div class="ob">${head}${spaceTag}<div class="ob-hero">${ring([...segs, { v: Math.max(0, rest), c: '#2E7D4F' }], Math.max(inc, used), { size: 220, sw: 20, center: `<b class="huge">${pct}<small>%</small></b><small>d'épargne prévue</small>` })}</div>
      <div class="card center"><h2>Ton espace ${s.kind === 'pro' ? 'Pro' : 'Perso'} est prêt ✨</h2>
      <p>Revenus <b>${eur0(inc)}</b> · Budget <b>${eur0(used)}</b> · À épargner <b class="${rest < 0 ? 'neg' : 'pos'}">${eur0(rest)}</b> / mois</p></div>
      <button class="btn primary wide" data-a="obFinish">Commencer</button></div>`;
  }
  // étape catégorie
  const c = CATS[step];
  const weekly = s.weekly[step];
  const val = s.budgets[step] ? (weekly === 'w' ? Math.round((s.budgets[step] * 12) / 52) : s.budgets[step]) : '';
  return `<div class="ob">${head}${spaceTag}<div class="ob-hero">${restRing}</div>
    <div class="card ob-card"><div class="row">${catIcon(step, 40)}<div><b>${c.n}</b><small>Budget par ${weekly === 'w' ? 'semaine' : 'mois'}</small></div><button class="chip" data-a="obNext">Passer</button></div>
      <label class="bigin"><input data-in="obCat" data-c="${step}" inputmode="decimal" placeholder="0" value="${esc(val)}" autofocus><span>€</span></label>
      ${c.weekly ? `<div class="two"><button class="opt ${weekly === 'w' ? 'on' : ''}" data-a="obWeekly" data-v="w">${icon('calendar', 18)}<b>Chaque semaine</b><small>${val && weekly === 'w' ? eur0(val) + '/semaine' : 'Montant hebdo'}</small></button><button class="opt ${weekly !== 'w' ? 'on' : ''}" data-a="obWeekly" data-v="m">${icon('clock', 18)}<b>Ça dépend</b><small>${s.budgets[step] ? eur0(s.budgets[step]) + '/mois' : 'Montant mensuel'}</small></button></div>` : ''}
    </div>
    <p class="hint">Tu pourras modifier ce montant plus tard</p>
    <button class="btn primary wide" data-a="obNext">Continuer</button></div>`;
}

// ============ application ============
function header(title) {
  return `<header class="top"><div class="sw">
      <button class="${S.current === 'perso' ? 'on' : ''}" data-a="space" data-s="perso">${icon('user', 15)} Perso</button>
      <button class="${S.current === 'pro' ? 'on' : ''}" data-a="space" data-s="pro">${icon('pro', 15)} Pro</button></div>
    <div class="top-r"><button class="ib" data-a="settings" aria-label="Réglages">${icon('settings', 20)}</button>${noPin() ? '' : `<button class="ib" data-a="lock" aria-label="Verrouiller">${icon('lock', 20)}</button>`}</div></header>
    ${title ? `<h1 class="ttl">${title}</h1>` : ''}`;
}

function nav() {
  const t = [['recap', 'dash', 'Récap'], ['patrimoine', 'wallet', 'Patrimoine'], ['budget', 'pie', 'Budget'], ['calendrier', 'calendar', 'Calendrier'], ['add', 'plus', ''], ['synthese', 'bars', 'Synthèse'], ['objectifs', 'target', 'Objectifs'], ['activite', 'activity', 'Activité']];
  return `<nav class="nav">${t.map(([k, i, n]) => k === 'add' ? `<button class="fab" data-a="addTx" aria-label="Ajouter">${icon('plus', 28, 2.4)}</button>` : `<button class="${ui.tab === k ? 'on' : ''}" data-a="tab" data-t="${k}">${icon(i, 22)}<span>${n}</span></button>`).join('')}</nav>`;
}

function patrimoineView() {
  const s = sp();
  const total = s.accounts.reduce((t, a) => t + accBalance(s, a), 0);
  const inM = realIncome(s, curYm()), outM = realExpense(s, curYm()), rest = inM - outM;
  const ym = curYm();
  const fees = feesByAccount(s);
  return `${header()}<section class="pat">
    <div class="pat-total"><small>Total Patrimoine</small><div class="pat-n"><b>${ui.hide ? '•••• €' : eur(total)}</b><button class="ib sm" data-a="hide">${icon(ui.hide ? 'eye' : 'eyeoff', 18)}</button></div></div>
    ${alertsHtml(s)}
    <div class="cards">${s.accounts.map(bankCard).join('')}<button class="bcard add" data-a="newAcc">${icon('plus', 26)}<span>Ajouter une carte</span></button></div>
    <div class="reste ${rest < 0 ? 'bad' : ''}"><div><small>Il te reste ce mois-ci</small><b>${ui.hide ? '•••• €' : eur(rest)}</b></div><div class="reste-calc">${eur0(inM)} de revenus<br>− ${eur0(outM)} de dépenses</div></div>
    <button class="subbtn" data-a="subsEdit">${icon('calendar', 20)}<div class="grow"><b>Calendrier des abonnements</b><small>${s.subs.length} abonnement${s.subs.length > 1 ? 's' : ''} · ${eur0(subsTotal(s))} / mois</small></div>${icon('right', 18)}</button>
    <div class="card"><div class="blk-h"><b>${icon('pie', 18)} Mes dépenses de ${ymLabel(ym, true)}</b></div>${pieChart(s, ym, 220)}</div>
    <div class="kpis"><div class="kpi in">${icon('in', 18)}<small>Revenus ${ymLabel(ym)}</small><b>${eur0(inM)}</b></div>
      <div class="kpi out">${icon('out', 18)}<small>Dépenses ${ymLabel(ym)}</small><b>${eur0(outM)}</b></div></div>

    ${fees.total ? `<div class="card"><div class="row">${catIcon('frais', 36)}<div><b>Frais bancaires ${new Date().getFullYear()}</b><small>Ce que tes banques te prennent</small></div><b class="neg">${eur(fees.total)}</b></div>
      ${fees.list.map((f) => `<div class="feeline"><span>${esc(f.name)}</span><span>${eur(f.v)}</span></div>`).join('')}</div>` : ''}
  </section>`;
}
function feesByAccount(s) {
  const y = String(new Date().getFullYear()); const m = {};
  for (const t of s.tx) if (t.cat === 'frais' && t.date.startsWith(y)) { const k = t.accountId || '_'; m[k] = (m[k] || 0) - t.amount; }
  const list = Object.entries(m).map(([k, v]) => ({ name: k === '_' ? 'Sans compte' : (s.accounts.find((a) => a.id === k)?.bank || 'Compte'), v }));
  return { total: list.reduce((a, b) => a + b.v, 0), list };
}

function budgetView() {
  const s = sp(), ym = ui.ym;
  const months = [addMonths(ym, -1), ym, addMonths(ym, 1)];
  const top = `<div class="bhead">${header()}
    <div class="months"><button data-a="month" data-d="-1">${ymShort(months[0])}</button><b>${ymShort(ym)}</b><button data-a="month" data-d="1">${ymShort(months[2])}</button></div>
    <div class="seg"><button class="${ui.bsub === 'calendrier' ? 'on' : ''}" data-a="bsub" data-v="calendrier">${icon('calendar', 16)} Calendrier</button><button class="${ui.bsub === 'budget' ? 'on' : ''}" data-a="bsub" data-v="budget">${icon('wallet', 16)} Budget</button><button class="${ui.bsub === 'prevision' ? 'on' : ''}" data-a="bsub" data-v="prevision">${icon('trend', 16)} Prévision</button></div>
    <div class="range">1 ${ymLabel(ym).split(' ')[0]} → ${daysIn(ym)} ${ymLabel(ym).split(' ')[0]}</div></div>`;
  const body = ui.bsub === 'calendrier' ? calendarView(s, ym) : ui.bsub === 'prevision' ? previsionView(s, ym) : ui.bsub === 'recap' ? recapView(s) : budgetMain(s, ym);
  return `${top}<section class="sheet">${body}</section>`;
}

function budgetMain(s, ym) {
  const inc = ui.mode === 'prevu' ? incomeOfMonth(s, ym) : realIncome(s, ym);
  const by = ui.mode === 'prevu' ? plannedByCat(s, ym) : realByCat(s, ym);
  const dep = Object.entries(by).filter(([c]) => c !== 'revenu').reduce((a, [, v]) => a + v, 0);
  const ep = inc - dep;
  const pct = inc ? Math.round((ep / inc) * 100) : 0;
  const dpct = inc ? Math.round((dep / inc) * 100) : 0;
  const entries = Object.entries(by).filter(([c, v]) => c !== 'revenu' && v > 0).sort((a, b) => b[1] - a[1]);
  const segs = [...entries.map(([c, v]) => ({ v, c: CATS[c].c })), { v: Math.max(0, ep), c: '#E9E2D2' }];
  // bulles d'icônes autour du donut
  let acc = 0; const tot = Math.max(inc, dep) || 1;
  const bubbles = entries.map(([c, v]) => { if (v / tot < 0.05) { acc += v; return ''; } const mid = (acc + v / 2) / tot; acc += v; const a = mid * 2 * Math.PI - Math.PI / 2; return `<span class="bub" style="left:${50 + Math.cos(a) * 58}%;top:${50 + Math.sin(a) * 58}%;--c:${CATS[c].c}">${icon(CATS[c].i, 14)}</span>`; }).join('');
  const plan = plannedByCat(s, ym), real = realByCat(s, ym);
  const groups = [...new Set([...Object.keys(plan), ...Object.keys(real)])].filter((c) => c !== 'revenu').sort((a, b) => (plan[b] || real[b] || 0) - (plan[a] || real[a] || 0));
  const flows = [...entries.map(([c, v]) => ({ n: CATS[c].n, v, c: CATS[c].c })), { n: 'Épargne', v: Math.max(0, ep), c: '#2E7D4F' }];
  return `<div class="seg2"><button class="${ui.mode === 'prevu' ? 'on' : ''}" data-a="mode" data-v="prevu">${icon('clock', 14)} Prévu</button><button class="${ui.mode === 'reel' ? 'on' : ''}" data-a="mode" data-v="reel">${icon('pie', 14)} Réel</button></div>
    <div class="epill ${pct < 0 ? 'bad' : ''}">${icon('piggy', 16)} ${pct} % d'épargne ${ui.mode === 'prevu' ? 'prévue' : 'ce mois-ci'}</div>
    <div class="pie-top">${pieChart(s, ym, 240, by, ui.mode === 'prevu' ? 'Total prévu' : 'Total dépensé')}</div>
    <div class="split"><div><small>Dépenses (${dpct} %)</small><b class="neg">${eur0(dep)}</b></div><div class="r"><small>Épargne (${pct} %)</small><b class="pos">${eur0(ep)}</b></div></div>
    <div class="bar2"><span style="width:${Math.min(100, Math.max(0, dpct))}%"></span></div>

    <div class="blk"><div class="blk-h"><b>Revenus</b><b>${eur0(incomeOfMonth(s, ym))}</b></div>
      ${(() => { const ri = realIncome(s, ym), rd = realExpense(s, ym), rr = ri - rd; const attendu = Math.max(0, incomeOfMonth(s, ym) - ri); return `<div class="reste in-blk ${rr < 0 ? 'bad' : ''}"><div><small>Il te reste</small><b>${eur(rr)}</b></div><div class="reste-calc">${eur0(ri)} de revenus<br>− ${eur0(rd)} de dépenses</div></div><div class="pbar big"><span style="width:${ri ? Math.min(100, Math.max(0, (rr / ri) * 100)) : 0}%;background:${rr < 0 ? '#D9534F' : '#2E7D4F'}"></span></div>`; })()}
      ${(() => { const att = Math.max(0, incomeOfMonth(s, ym) - realIncome(s, ym)); return att ? `<p class="hint2">Encore attendu ce mois : <b class="pos">+${eur(att)}</b> (pas encore reçu, donc pas compté)</p>` : ''; })()}
      <small class="subh">${icon('reset', 13)} Revenus récurrents</small>
      <p class="hint">Touche un revenu pour saisir son montant de ${ymLabel(ym, true)}.</p>
      ${s.incomes.filter((r) => r.kind !== 'ponct' && (!r.end || ym <= r.end.slice(0, 7))).map((r) => incRow(r, ym)).join('') || '<p class="empty">Aucun.</p>'}
      <small class="subh">${icon('calendar', 13)} Revenus ponctuels de ${ymLabel(ym, true)}</small>
      ${s.incomes.filter((r) => r.kind === 'ponct' && (r.date || '').startsWith(ym)).map((r) => incRow(r, ym)).join('') || '<p class="empty">Aucun revenu ponctuel ce mois-ci.</p>'}
      <div class="two"><button class="addline" data-a="newIncome" data-k="rec">${icon('plus', 16)} Revenu récurrent</button><button class="addline" data-a="newIncome" data-k="ponct">${icon('plus', 16)} Revenu ponctuel</button></div></div>

    <div class="blk"><div class="blk-h"><b>Dépenses par groupe</b><b>${eur0(dep)}</b></div>
      ${groups.map((c) => { const p = plan[c] || 0, r = real[c] || 0, w = p ? Math.min(100, (r / p) * 100) : r ? 100 : 0; return `<button class="line" data-a="${c === 'abonnements' ? 'subsEdit' : 'editBudget'}" data-c="${c}">${catIcon(c, 36)}<div class="grow"><div class="lh"><b>${CATS[c].n}</b><span><b class="${r > p && p ? 'neg' : ''}">${eur0(r)}</b><small> / ${eur0(p)}</small></span></div><div class="pbar"><span style="width:${w}%;background:${r > p && p ? '#D9534F' : CATS[c].c}"></span></div></div></button>`; }).join('')}
      <button class="addline" data-a="editAllBudgets">${icon('edit', 16)} Modifier mes budgets</button></div>

    <div class="blk"><div class="blk-h"><b>Où part ton argent</b><small>${ui.mode === 'prevu' ? 'Prévu' : 'Réel'}</small></div>${sankey(inc, flows)}</div>

    <div class="blk tips"><div class="blk-h"><b>${icon('bulb', 18)} Conseils</b></div>${tips(s, ym).map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;
}

// ===== Récap : par mois, par année, avec le détail de toutes les opérations =====
function recapTotals(list) {
  let inc = 0, out = 0; const by = {};
  for (const t of list) { if (t.amount > 0) inc += t.amount; else { out -= t.amount; by[t.cat] = (by[t.cat] || 0) - t.amount; } }
  return { inc, out, net: inc - out, by };
}
function recapRow(key, label, t, max) {
  return `<button class="rrow" data-a="rSel" data-k="${key}"><div class="rr-top"><b>${label}</b><span class="${t.net < 0 ? 'neg' : 'pos'}">${t.net >= 0 ? '+' : ''}${eur0(t.net)}</span></div>
    <div class="rr-bars"><span class="in" style="width:${(t.inc / max) * 100}%"></span><span class="out" style="width:${(t.out / max) * 100}%"></span></div>
    <div class="rr-sub"><small class="pos">Entrées ${eur0(t.inc)}</small><small class="neg">Sorties ${eur0(t.out)}</small>${icon('right', 16)}</div></button>`;
}
function recapView(s) {
  const head = `<div class="seg2"><button class="${ui.rView === 'mois' ? 'on' : ''}" data-a="rView" data-v="mois">${icon('calendar', 14)} Par mois</button><button class="${ui.rView === 'annee' ? 'on' : ''}" data-a="rView" data-v="annee">${icon('trend', 14)} Par année</button></div>`;
  if (ui.rSel) return recapDetail(s, ui.rSel);
  if (ui.rView === 'annee') {
    const years = [...new Set(s.tx.map((t) => t.date.slice(0, 4)))].sort().reverse();
    if (!years.length) return head + '<p class="empty center-t">Aucune opération pour l\'instant.</p>';
    const tots = years.map((y) => [y, recapTotals(s.tx.filter((t) => t.date.startsWith(y)))]);
    const max = Math.max(1, ...tots.map(([, t]) => Math.max(t.inc, t.out)));
    return head + `<div class="blk">${tots.map(([y, t]) => recapRow(y, `Année ${y}`, t, max)).join('')}</div>`;
  }
  const y = String(ui.rYear);
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).filter((m) => m === curYm() || s.tx.some((t) => t.date.startsWith(m))).reverse();
  const tots = months.map((m) => [m, recapTotals(txOfMonth(s, m))]);
  const yt = recapTotals(s.tx.filter((t) => t.date.startsWith(y)));
  const max = Math.max(1, ...tots.map(([, t]) => Math.max(t.inc, t.out)));
  return head + `<div class="ysel"><button class="ib" data-a="rYear" data-d="-1">${icon('left', 20)}</button><b>${y}</b><button class="ib" data-a="rYear" data-d="1">${icon('right', 20)}</button></div>
    <div class="rsum"><div><small>Entrées ${y}</small><b class="pos">${eur0(yt.inc)}</b></div><div><small>Sorties ${y}</small><b class="neg">${eur0(yt.out)}</b></div><div><small>Solde</small><b class="${yt.net < 0 ? 'neg' : 'pos'}">${eur0(yt.net)}</b></div></div>
    <div class="blk">${tots.length ? tots.map(([m, t]) => recapRow(m, ymLabel(m, true).replace(/^./, (c) => c.toUpperCase()), t, max)).join('') : '<p class="empty">Aucun mois.</p>'}</div>`;
}
function recapDetail(s, key) {
  const isYear = key.length === 4;
  const list = s.tx.filter((t) => t.date.startsWith(key)).sort((a, b) => b.date.localeCompare(a.date));
  const t = recapTotals(list);
  const title = isYear ? `Année ${key}` : ymLabel(key, true).replace(/^./, (c) => c.toUpperCase());
  const shown = list.filter((x) => (ui.rList === 'in' ? x.amount > 0 : ui.rList === 'out' ? x.amount < 0 : true));
  const cats = Object.entries(t.by).sort((a, b) => b[1] - a[1]);
  let monthly = '';
  if (isYear) {
    const ms = Array.from({ length: 12 }, (_, i) => `${key}-${pad(i + 1)}`).map((m) => [m, recapTotals(txOfMonth(s, m))]);
    const mx = Math.max(1, ...ms.map(([, v]) => Math.max(v.inc, v.out)));
    monthly = `<div class="blk"><div class="blk-h"><b>Mois par mois</b></div><div class="ybars">${ms.map(([m, v]) => `<button class="yb" data-a="rSel" data-k="${m}"><div class="yb-c"><span class="in" style="height:${(v.inc / mx) * 110}px"></span><span class="out" style="height:${(v.out / mx) * 110}px"></span></div><small>${mShort(m)}</small></button>`).join('')}</div><p class="hint"><span class="lg in"></span> Entrées <span class="lg out"></span> Sorties · touche un mois pour le détail</p></div>`;
  }
  return `<button class="back" data-a="rBack">${icon('left', 18)} Retour au récap</button>
    <h2 class="rtitle">${title}</h2>
    <div class="rsum"><div><small>Entrées</small><b class="pos">${eur(t.inc)}</b></div><div><small>Sorties</small><b class="neg">${eur(t.out)}</b></div><div><small>Il reste</small><b class="${t.net < 0 ? 'neg' : 'pos'}">${eur(t.net)}</b></div></div>
    ${monthly}
    <div class="blk"><div class="blk-h"><b>${icon('pie', 18)} Dépenses par catégorie</b></div>${pieChart(s, key, 200, t.by)}</div>
    <div class="blk"><div class="blk-h"><b>Toutes les opérations</b><small>${shown.length}</small></div>
      <div class="seg2 full"><button class="${ui.rList === 'out' ? 'on' : ''}" data-a="rList" data-v="out">Dépenses (${list.filter((x) => x.amount < 0).length})</button><button class="${ui.rList === 'in' ? 'on' : ''}" data-a="rList" data-v="in">Entrées (${list.filter((x) => x.amount > 0).length})</button><button class="${ui.rList === 'all' ? 'on' : ''}" data-a="rList" data-v="all">Tout</button></div>
      ${shown.length ? shown.slice(0, 1500).map((x) => `<div class="rline">${txLine(x).replace('<button class="line"', '<button class="line"')}<small class="rdate">${dateLabel(x.date)}</small></div>`).join('') : '<p class="empty">Aucune opération.</p>'}
      ${shown.length ? `<div class="pl-row tot"><b class="grow">Total ${ui.rList === 'in' ? 'des entrées' : ui.rList === 'out' ? 'des dépenses' : '(entrées − dépenses)'}</b><b>${eur(shown.reduce((a, x) => a + x.amount, 0))}</b></div>` : ''}</div>`;
}

// ===== Synthèse avec graphiques =====
const INC_TYPES = [['Salaire', 'wallet'], ['Prime', 'gift'], ['Vente', 'store'], ['Prestation / freelance', 'pro'], ['Aide / CAF', 'hand-coins'], ['Remboursement', 'receipt'], ['Loyer perçu', 'house'], ['Pension', 'piggy'], ['Autre', 'spark']];
const incIcon = (r, size = 36) => { const ty = INC_TYPES.find((x) => x[0] === r.type); return `<span class="ci" style="--c:#2E7D4F;width:${size}px;height:${size}px">${icon(ty ? ty[1] : 'in', size * 0.5)}</span>`; };
function incRow(r, ym = ui.ym || curYm()) {
  if (r.kind !== 'ponct') {
    const has = r.amounts && r.amounts[ym] != null; const v = incAmt(r, ym);
    return `<button class="line" data-a="incMonth" data-id="${r.id}" data-ym="${ym}">${incIcon(r)}<div class="grow"><b class="ell">${esc(r.name)}</b><small><span class="tag g">Récurrent</span> le ${r.day} · ${has ? `montant de ${ymLabel(ym, true)}` : r.variable ? 'montant variable' : 'montant habituel'}${r.type ? ` · ${esc(r.type)}` : ''}</small></div>${!v && r.variable ? `<span class="chip warnc">À saisir</span>` : `<b class="pos">+${eur(v)}</b>`}<span class="ib sm editm">${icon('edit', 15)}</span></button>`;
  }
  const when = r.kind === 'ponct' ? `<span class="tag p">Ponctuel</span> le ${r.date ? dateLabel(r.date) : '—'}` : `<span class="tag g">Récurrent</span> chaque mois, le ${r.day}${r.end ? ` · jusqu'au ${dateLabel(r.end)}` : ''}`;
  return `<button class="line" data-a="editIncome" data-id="${r.id}">${incIcon(r)}<div class="grow"><b class="ell">${esc(r.name)}</b><small>${when}${r.type ? ` · ${esc(r.type)}` : ''}</small></div><b class="pos">+${eur(+r.amount)}</b></button>`;
}
function barsChart(data, w = 340, h = 180) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.a, d.b)));
  const n = data.length, gw = (w - 10) / n, bw = Math.min(14, gw / 3);
  let out = '';
  [0.25, 0.5, 0.75, 1].forEach((f) => { const y = h - 24 - (h - 40) * f; out += `<line x1="0" x2="${w}" y1="${y}" y2="${y}" class="grid"/>`; });
  data.forEach((d, i) => {
    const x = 5 + i * gw + gw / 2, ha = ((h - 40) * d.a) / max, hb = ((h - 40) * d.b) / max;
    out += `<rect x="${x - bw - 1}" y="${h - 24 - ha}" width="${bw}" height="${Math.max(1.5, ha)}" rx="3" fill="#3f9a66"><title>Entrées ${eur0(d.a)}</title></rect>`;
    out += `<rect x="${x + 1}" y="${h - 24 - hb}" width="${bw}" height="${Math.max(1.5, hb)}" rx="3" fill="#d9534f"><title>Sorties ${eur0(d.b)}</title></rect>`;
    out += `<text x="${x}" y="${h - 6}" text-anchor="middle" class="ax ${d.cur ? 'cur' : ''}">${d.l}</text>`;
  });
  return `<svg viewBox="0 0 ${w} ${h}" class="chart">${out}</svg><p class="hint"><span class="lg in"></span> Entrées <span class="lg out"></span> Sorties</p>`;
}
function lineChart(points, w = 340, h = 170, color = '#7c5ce0') {
  const vals = points.map((p) => p.v), min = Math.min(0, ...vals), max = Math.max(1, ...vals), rng = max - min || 1;
  const n = points.length, step = (w - 40) / Math.max(1, n - 1);
  const X = (i) => 20 + i * step, Y = (v) => 26 + (h - 56) * (1 - (v - min) / rng);
  const pts = points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ');
  const zero = Y(0);
  return `<svg viewBox="0 0 ${w} ${h}" class="chart"><defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    <line x1="0" x2="${w}" y1="${zero}" y2="${zero}" class="grid"/>
    <polygon points="${X(0)},${zero} ${pts} ${X(n - 1)},${zero}" fill="url(#lg1)"/>
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${points.map((p, i) => `<circle cx="${X(i)}" cy="${Y(p.v)}" r="${i === n - 1 ? 5 : 3}" fill="#fff" stroke="${color}" stroke-width="2.5"/><text x="${X(i)}" y="${h - 6}" text-anchor="middle" class="ax">${p.l}</text>`).join('')}
    <text x="${X(n - 1)}" y="${Y(points[n - 1].v) - 10}" text-anchor="end" class="lv">${eur0(points[n - 1].v)}</text></svg>`;
}
function hbars(items) {
  const max = Math.max(1, ...items.map((x) => x.v));
  return items.map((x) => `<div class="hb">${x.ic || ''}<div class="grow"><div class="lh"><b class="ell">${esc(x.n)}</b><b>${eur(x.v)}</b></div><div class="pbar"><span style="width:${(x.v / max) * 100}%;background:${x.c}"></span></div>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</div></div>`).join('');
}
function periodKeys() {
  if (ui.sPer === 'annee') { const y = String(ui.sYear); return { key: y, prev: String(ui.sYear - 1), label: `Année ${y}`, prevLabel: String(ui.sYear - 1) }; }
  return { key: ui.sYm, prev: addMonths(ui.sYm, -1), label: ymLabel(ui.sYm, true).replace(/^./, (c) => c.toUpperCase()), prevLabel: ymLabel(addMonths(ui.sYm, -1)) };
}
function syntheseView() {
  const s = sp();
  if (ui.rSel) return `${header('Synthèse')}<section class="synth">${recapDetail(s, ui.rSel)}</section>`;
  const P = periodKeys();
  const list = s.tx.filter((t) => t.date.startsWith(P.key));
  const T = recapTotals(list), Tp = recapTotals(s.tx.filter((t) => t.date.startsWith(P.prev)));
  const rate = T.inc ? Math.round((T.net / T.inc) * 100) : 0;
  const delta = Tp.out ? Math.round(((T.out - Tp.out) / Tp.out) * 100) : null;
  // séries pour graphiques
  const series = ui.sPer === 'annee'
    ? Array.from({ length: 12 }, (_, i) => `${P.key}-${pad(i + 1)}`)
    : Array.from({ length: 6 }, (_, i) => addMonths(P.key, i - 5));
  const sd = series.map((m) => { const t = recapTotals(txOfMonth(s, m)); return { l: mShort(m), a: t.inc, b: t.out, net: t.net, cur: m === curYm() }; });
  let cum = 0; const line = sd.map((d) => ({ l: d.l, v: (cum += d.net) }));
  const top = list.filter((t) => t.amount < 0).sort((a, b) => a.amount - b.amount).slice(0, 5).map((t) => ({ n: t.label, v: -t.amount, c: CATS[t.cat]?.c || '#999', ic: catIcon(t.cat, 32), sub: `${CATS[t.cat]?.n || 'Autres'} · ${dateLabel(t.date)}` }));
  const banks = {}; for (const t of list) if (t.amount < 0) { const a = s.accounts.find((x) => x.id === t.accountId); const k = a ? a.bank : 'Sans compte'; banks[k] = (banks[k] || 0) - t.amount; }
  const bankItems = Object.entries(banks).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ n, v, c: '#7c5ce0', ic: `<span class="ci" style="--c:#7c5ce0">${icon('card', 16)}</span>` }));
  // intérêts bancaires (année de la période)
  const y = P.key.slice(0, 4);
  const it = s.tx.filter((t) => t.cat === 'interets' && t.date.startsWith(y)).sort((a, b) => b.date.localeCompare(a.date));
  const itIn = it.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0), itOut = it.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0);
  const itM = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).map((m) => { const l = it.filter((t) => t.date.startsWith(m)); return { l: mShort(m), a: l.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0), b: l.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0) }; });
  return `${header('Synthèse')}<section class="synth">
    <div class="seg2"><button class="${ui.sPer === 'mois' ? 'on' : ''}" data-a="sPer" data-v="mois">${icon('calendar', 14)} Mois</button><button class="${ui.sPer === 'annee' ? 'on' : ''}" data-a="sPer" data-v="annee">${icon('trend', 14)} Année</button></div>
    <div class="ysel"><button class="ib" data-a="sNav" data-d="-1">${icon('left', 20)}</button><b>${P.label}</b><button class="ib" data-a="sNav" data-d="1">${icon('right', 20)}</button></div>
    <div class="kgrid">
      <div class="kc in"><span>${icon('in', 18)}</span><small>Entrées</small><b>${eur0(T.inc)}</b></div>
      <div class="kc out"><span>${icon('out', 18)}</span><small>Sorties</small><b>${eur0(T.out)}</b>${delta !== null ? `<em class="${delta > 0 ? 'neg' : 'pos'}">${delta > 0 ? '▲' : '▼'} ${Math.abs(delta)} % vs ${P.prevLabel}</em>` : ''}</div>
      <div class="kc net ${T.net < 0 ? 'bad' : ''}"><span>${icon('wallet', 18)}</span><small>Il reste</small><b>${eur0(T.net)}</b></div>
      <div class="kc rate"><span>${icon('piggy', 18)}</span><small>Taux d'épargne</small><b>${rate} %</b></div>
    </div>
    <div class="blk"><div class="blk-h"><b>${icon('bars', 18)} Entrées et sorties</b><small>${ui.sPer === 'annee' ? y : '6 derniers mois'}</small></div>${barsChart(sd)}</div>
    <div class="blk"><div class="blk-h"><b>${icon('line', 18)} Évolution de ton épargne</b><small>cumulée</small></div>${lineChart(line)}</div>
    <div class="blk"><div class="blk-h"><b>${icon('pie', 18)} Dépenses par catégorie</b></div>${pieChart(s, P.key, 210, T.by)}</div>
    <div class="blk"><div class="blk-h"><b>${icon('trophy', 18)} Tes 5 plus grosses dépenses</b></div>${top.length ? hbars(top) : '<p class="empty">Aucune dépense.</p>'}</div>
    ${bankItems.length ? `<div class="blk"><div class="blk-h"><b>${icon('card', 18)} Dépenses par banque</b></div>${hbars(bankItems)}</div>` : ''}
    <div class="blk int"><div class="blk-h"><b>${icon('percent', 18)} Intérêts bancaires ${y}</b></div>
      <div class="rsum"><div><small>Reçus</small><b class="pos">+${eur(itIn)}</b></div><div><small>Payés</small><b class="neg">−${eur(itOut)}</b></div><div><small>Bilan</small><b class="${itIn - itOut < 0 ? 'neg' : 'pos'}">${eur(itIn - itOut)}</b></div></div>
      ${it.length ? barsChart(itM).replace('Entrées <span', 'Intérêts reçus <span').replace('Sorties</p>', 'Intérêts payés (agios…)</p>') + `<div class="int-list">${it.slice(0, 200).map(txLine).join('')}</div>` : `<p class="empty">Aucun intérêt enregistré en ${y}. Les intérêts de livret (reçus) et les agios / intérêts débiteurs (payés) sont détectés automatiquement à l'import des relevés, ou ajoute-les avec la catégorie « Intérêts bancaires ».</p>`}
      ${(() => { const add = it.filter((t) => t.amount < 0).length; return add && itOut > 0 ? `<p class="tipx">${icon('bulb', 16)} Tu as payé ${eur(itOut)} d'intérêts en ${y}. Éviter le découvert, même quelques jours, supprime ces agios.</p>` : ''; })()}
      <button class="addline" data-a="addInterest">${icon('plus', 16)} Ajouter un intérêt</button></div>
    <div class="blk"><div class="blk-h"><b>${icon('file', 18)} Récap détaillé ${ui.sPer === 'annee' ? 'par année' : y}</b></div>${recapList(s, y)}</div>
  </section>`;
}
function recapList(s, y) {
  if (ui.sPer === 'annee') {
    const years = [...new Set(s.tx.map((t) => t.date.slice(0, 4)))].sort().reverse();
    const tots = years.map((yy) => [yy, recapTotals(s.tx.filter((t) => t.date.startsWith(yy)))]);
    const max = Math.max(1, ...tots.map(([, t]) => Math.max(t.inc, t.out)));
    return tots.length ? tots.map(([yy, t]) => recapRow(yy, `Année ${yy}`, t, max)).join('') : '<p class="empty">Aucune opération.</p>';
  }
  const months = Array.from({ length: 12 }, (_, i) => `${y}-${pad(i + 1)}`).filter((m) => m === curYm() || s.tx.some((t) => t.date.startsWith(m))).reverse();
  const tots = months.map((m) => [m, recapTotals(txOfMonth(s, m))]);
  const max = Math.max(1, ...tots.map(([, t]) => Math.max(t.inc, t.out)));
  return tots.length ? tots.map(([m, t]) => recapRow(m, ymLabel(m, true).replace(/^./, (c) => c.toUpperCase()), t, max)).join('') + `<p class="hint">Touche un mois pour voir le listing complet des entrées et des dépenses.</p>` : '<p class="empty">Aucune opération.</p>';
}

// ===== Calendrier des abonnements =====
const subColor = (r) => r.color || (SUBS.perso.concat(SUBS.pro).find((x) => x[0] === r.name) || [0, '#6A5ACD'])[1];
const subLogo = (r, size = 30) => { const k = SUBS.perso.concat(SUBS.pro).find((x) => x[0] === r.name); const l = r.icon ? icon(r.icon, size * 0.5) : esc((k && k[2]) || r.name.slice(0, 2)); return `<span class="slogo" style="background:${subColor(r)};width:${size}px;height:${size}px;font-size:${size * 0.36}px">${l}</span>`; };
const FREQ = { mensuel: 'Tous les mois', hebdo: 'Chaque semaine', trimestriel: 'Tous les 3 mois', annuel: 'Une fois par an' };
const isPonct = (r) => r.freq === 'ponctuel';
const WD = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
function subsCalView(s, page) {
  const ym = ui.subYm; const n = daysIn(ym); const [y, m] = ym.split('-').map(Number);
  const first = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const per = {}; let total = 0;
  for (const r of s.subs) for (const d of subDays(r, ym)) { (per[d] = per[d] || []).push(r); total += +r.amount || 0; }
  const inc = {}; let incTot = 0; for (const r of s.incomes) for (const d of incDaysM(r, ym)) { (inc[d] = inc[d] || []).push(r); incTot += incAmt(r, ym); }
  const tdy = today();
  const realOut = {}, realIn = {}; let rOut = 0, rIn = 0;
  for (const t of txOfMonth(s, ym)) { const dd = +t.date.slice(8); if (t.amount < 0) { realOut[dd] = (realOut[dd] || 0) - t.amount; rOut -= t.amount; } else { realIn[dd] = (realIn[dd] || 0) + t.amount; rIn += t.amount; } }
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const iso = `${ym}-${pad(d)}`; const past = iso <= tdy;
    const list = past ? [] : (per[d] || []);
    const il = past ? [] : (inc[d] || []);
    const ro = past ? realOut[d] || 0 : 0, ri = past ? realIn[d] || 0 : 0;
    cells += `<button class="sday ${iso === tdy ? 'tdy' : ''} ${iso < tdy ? 'past' : ''} ${ui.subDay === d ? 'sel' : ''} ${list.length || ro ? 'has' : ''} ${il.length || ri ? 'hasin' : ''}" data-a="subDaySel" data-d="${d}"><span class="dn">${d}</span>${ri ? `<em class="pin">+${eur0(ri)}</em>` : ''}${il.length ? `<em class="pin">+${eur0(il.reduce((a, r) => a + incAmt(r, ym), 0))}</em>` : ''}${ro ? `<em>-${eur0(ro)}</em>` : ''}<div class="sl">${list.slice(0, 3).map((r) => `<span class="${isPonct(r) ? 'pmark' : ''}">${subLogo(r, 16)}</span>`).join('')}${list.length > 3 ? `<i>+${list.length - 3}</i>` : ''}</div>${list.length ? `<em>${eur0(list.reduce((a, r) => a + (+r.amount || 0), 0))}</em>` : ''}</button>`;
  }
  const upcoming = [];
  for (let k = 0; k < 3; k++) { const mm = addMonths(curYm(), k); for (const r of s.subs) for (const d of subDays(r, mm)) { const iso = `${mm}-${pad(d)}`; if (iso >= tdy) upcoming.push({ r, iso }); } }
  upcoming.sort((a, b) => a.iso.localeCompare(b.iso));
  const daysTo = (iso) => Math.round((new Date(iso) - new Date(tdy)) / 86400000);
  const dayList = ui.subDay ? (per[ui.subDay] || []) : null;
  const yearTotal = s.subs.reduce((a, r) => a + subMonthly(r) * 12, 0);
  return `${page ? '' : `<h2>${icon('calendar', 22)} Calendrier des abonnements</h2>`}
    <div class="ysel"><button class="ib" data-a="subMonth" data-d="-1">${icon('left', 20)}</button><b>${ymLabel(ym, true).replace(/^./, (c) => c.toUpperCase())}</b><button class="ib" data-a="subMonth" data-d="1">${icon('right', 20)}</button></div>
    <div class="rsum"><div><small>Dépenses du mois</small><b class="neg">−${eur0(rOut)}</b></div><div><small>Entrées du mois</small><b class="pos">+${eur0(rIn)}</b></div><div><small>Prélèvements à venir</small><b>${eur0([...Object.entries(per)].filter(([dd]) => `${ym}-${pad(dd)}` > tdy).reduce((a, [, l]) => a + l.reduce((b, r) => b + (+r.amount || 0), 0), 0))}</b></div></div><div class="rsum" hidden><div><small>Abonnements / an</small><b>${eur0(yearTotal)}</b></div></div>
    <p class="hint legend"><span class="lgd in"></span> entrée <span class="lgd out"></span> dépense <span class="lgd sub"></span> prélèvement à venir</p>
    <div class="cal scal"><div class="cal-h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div></div>
    ${dayList ? `<div class="blk"><div class="blk-h"><b>Le ${ui.subDay} ${ymLabel(ym, true)}</b></div>${txOfMonth(s, ym).filter((t) => +t.date.slice(8) === ui.subDay).map(txLine).join('')}${`${ym}-${pad(ui.subDay)}` > tdy ? (inc[ui.subDay] || []).map(incRow).join('') + dayList.map((r) => subRow(r)).join('') : ''}${!dayList.length && !(inc[ui.subDay] || []).length && !txOfMonth(s, ym).some((t) => +t.date.slice(8) === ui.subDay) ? '<p class="empty">Rien ce jour-là.</p>' : ''}</div>` : ''}
    <div class="blk"><div class="blk-h"><b>${icon('clock', 18)} Prochains prélèvements</b></div>${upcoming.slice(0, 8).map(({ r, iso }) => { const dt = daysTo(iso); return `<button class="line" data-a="subEdit" data-id="${r.id}">${subLogo(r, 36)}<div class="grow"><b class="ell">${esc(r.name)}</b><small>${dateLabel(iso)} · ${dt === 0 ? "aujourd'hui" : dt === 1 ? 'demain' : `dans ${dt} jours`}</small></div><b>${eur(+r.amount)}</b></button>`; }).join('') || '<p class="empty">Aucun prélèvement prévu.</p>'}</div>
    <div class="blk"><div class="blk-h"><b>${icon('reset', 18)} Abonnements récurrents</b><b>${eur0(subsTotal(s))}/mois</b></div>${s.subs.filter((r) => !isPonct(r)).sort((a, b) => ((a.end && a.end < today()) - (b.end && b.end < today()))).map((r) => subRow(r)).join('') || '<p class="empty">Aucun abonnement récurrent.</p>'}
      <button class="addline" data-a="subNew" data-k="rec">${icon('plus', 16)} Ajouter un abonnement récurrent</button></div>
    <div class="blk"><div class="blk-h"><b>${icon('calendar', 18)} Paiements ponctuels</b><b>${eur0(s.subs.filter((r) => isPonct(r) && r.date >= today()).reduce((a, r) => a + (+r.amount || 0), 0))} à venir</b></div>${s.subs.filter(isPonct).sort((a, b) => (a.date || '').localeCompare(b.date || '')).map((r) => subRow(r)).join('') || '<p class="empty">Aucun paiement ponctuel. Ex : assurance annuelle payée une fois, achat prévu, frais d\'inscription…</p>'}
      <button class="addline" data-a="subNew" data-k="ponct">${icon('plus', 16)} Ajouter un paiement ponctuel</button></div>
    <div class="blk"><div class="blk-h"><b>${icon('in', 18)} Revenus</b><b class="pos">${eur0(incTot)} ce mois</b></div>${s.incomes.filter((r) => r.kind !== 'ponct' || (r.date || '') >= today().slice(0, 7)).map((r) => incRow(r, ym)).join('') || '<p class="empty">Aucun revenu.</p>'}
      <div class="two"><button class="addline" data-a="newIncome" data-k="rec">${icon('plus', 16)} Revenu récurrent</button><button class="addline" data-a="newIncome" data-k="ponct">${icon('plus', 16)} Revenu ponctuel</button></div></div>`;
}
const incDaysM = (r, ym) => r.kind === 'ponct' ? (r.date && r.date.slice(0, 7) === ym ? [+r.date.slice(8, 10)] : []) : (r.end && ym > r.end.slice(0, 7) ? [] : [Math.min(+r.day || 1, daysIn(ym))]);
// ===== Alerte solde négatif : projection sur 35 jours par compte =====
function projections(s) {
  const tdy = today(), limit = new Date(Date.now() + 35 * 86400000).toISOString().slice(0, 10);
  const seuil = +(S.settings.alertMin || 0);
  const out = [];
  s.accounts.forEach((a, idx) => {
    const ev = [];
    const mine = (r) => r.accountId === a.id || (!r.accountId && idx === 0);
    for (let k = 0; k < 2; k++) {
      const mm = addMonths(curYm(), k);
      for (const r of s.subs) if (mine(r)) for (const d of subDays(r, mm)) { const iso = `${mm}-${pad(d)}`; if (iso > tdy && iso <= limit) ev.push({ iso, v: -(+r.amount || 0), n: r.name }); }
      for (const r of s.incomes) if (mine(r)) for (const d of incDaysM(r, mm)) { const iso = `${mm}-${pad(d)}`; if (iso > tdy && iso <= limit) ev.push({ iso, v: incAmt(r, mm), n: r.name }); }
    }
    ev.sort((x, y) => x.iso.localeCompare(y.iso) || y.v - x.v);
    let bal = accBalance(s, a), low = bal, first = null;
    const now = bal;
    for (const e of ev) { bal += e.v; if (bal < low) low = bal; if (!first && bal < seuil) first = { ...e, bal }; }
    out.push({ a, now, low, first, seuil });
  });
  return out;
}
function alertsHtml(s) {
  const pr = projections(s); let html = '';
  for (const p of pr) {
    const name = esc(p.a.bank + (p.a.name ? ' · ' + p.a.name : ''));
    if (p.now < 0) html += `<div class="alert red">${icon('bulb', 20)}<div><b>${name} est à découvert</b><small>Solde actuel : ${eur(p.now)}. Remets de l'argent pour éviter les agios.</small></div></div>`;
    else if (p.now < p.seuil) html += `<div class="alert orange">${icon('bulb', 20)}<div><b>${name} est sous ton seuil d'alerte</b><small>Solde : ${eur(p.now)} (seuil ${eur0(p.seuil)}).</small></div></div>`;
    else if (p.first) html += `<div class="alert orange">${icon('calendar', 20)}<div><b>${name} risque de passer ${p.first.bal < 0 ? 'en négatif' : 'sous ton seuil'}</b><small>Le ${dateLabel(p.first.iso)}, après « ${esc(p.first.n)} » : solde prévu ${eur(p.first.bal)}.</small></div></div>`;
  }
  return html;
}

// ===== Notifications =====
const NATIVE = Capacitor.isNativePlatform();
function notifPlan() {
  const items = []; const tdy = today();
  for (const sp2 of Object.values(S.spaces)) {
    if (!sp2.onboarded) continue;
    const label = sp2.kind === 'pro' ? ' (Pro)' : '';
    for (let k = 0; k < 2; k++) {
      const mm = addMonths(curYm(), k);
      for (const r of sp2.subs) for (const d of subDays(r, mm)) {
        const iso = `${mm}-${pad(d)}`; if (iso <= tdy) continue;
        const acc = sp2.accounts.find((a) => a.id === r.accountId) || sp2.accounts[0];
        items.push({ at: iso, before: 1, title: `Prélèvement demain${label}`, body: `${r.name} : ${eur(+r.amount)}${acc ? ' sur ' + acc.bank : ''}` });
      }
    }
    for (const p of projections(sp2)) if (p.first) items.push({ at: p.first.iso, before: 2, title: `⚠️ Risque de découvert${label}`, body: `${p.a.bank} pourrait passer à ${eur(p.first.bal)} le ${dateLabel(p.first.iso)} (après ${p.first.n}).` });
  }
  return items;
}
let notifT = null;
function scheduleNotifs() { clearTimeout(notifT); notifT = setTimeout(doSchedule, 1500); }
async function doSchedule() {
  if (!S || S.settings.notif === false) return;
  const plan = notifPlan();
  if (NATIVE) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;
      const pend = await LocalNotifications.getPending();
      if (pend.notifications.length) await LocalNotifications.cancel({ notifications: pend.notifications.map((n) => ({ id: n.id })) });
      const hour = +(S.settings.notifHour ?? 9);
      const list = plan.map((it, i) => { const d = new Date(it.at + 'T00:00:00'); d.setDate(d.getDate() - it.before); d.setHours(hour, 0, 0, 0); return { id: 1000 + i, title: it.title, body: it.body, schedule: { at: d, allowWhileIdle: true }, smallIcon: 'ic_stat_olb', iconColor: '#7C5CE0' }; })
        .filter((n) => n.schedule.at > new Date()).slice(0, 60);
      if (list.length) await LocalNotifications.schedule({ notifications: list });
    } catch (e) { console.warn('notif', e); }
  } else if ('Notification' in window && Notification.permission === 'granted') {
    // ordinateur : rappel à l'ouverture, une fois par jour
    const key = 'olb.notifDay'; if (localStorage.getItem(key) === today()) return;
    localStorage.setItem(key, today());
    const soon = plan.filter((it) => { const d = new Date(it.at + 'T00:00:00'); d.setDate(d.getDate() - it.before); return d.toISOString().slice(0, 10) <= today(); });
    for (const it of soon.slice(0, 5)) try { new Notification(it.title, { body: it.body, icon: './icon.svg' }); } catch {}
  }
}
async function askNotifPermission() {
  try {
    if (NATIVE) { const r = await LocalNotifications.requestPermissions(); return r.display === 'granted'; }
    if ('Notification' in window) { const r = await Notification.requestPermission(); return r === 'granted'; }
  } catch {}
  return false;
}

// ===== Onglet Récap (tout en un, condensé) =====
function revenuePie(s, key, size = 220) {
  const list = s.tx.filter((t) => t.date.startsWith(key));
  let inc = list.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0);
  const prevu = !inc; if (prevu) inc = incomeOfMonth(s, key);
  const by = {}; for (const t of list) if (t.amount < 0) by[t.cat] = (by[t.cat] || 0) - t.amount;
  const out = Object.values(by).reduce((a, b) => a + b, 0);
  if (inc > out) by.reste = inc - out;
  const head = `<div class="rv-head"><div><small>Revenus${prevu ? ' prévus' : ''}</small><b class="pos">${eur(inc)}</b></div><div><small>Dépensé</small><b class="neg">${eur(out)}</b></div><div><small>${inc >= out ? 'Il te reste' : 'Dépassement'}</small><b class="${inc >= out ? 'pos' : 'neg'}">${eur(Math.abs(inc - out))}</b></div></div>`;
  if (!inc && !out) return head + '<p class="empty center-t">Aucun revenu ni dépense ce mois-ci.</p>';
  return head + pieChart(s, key, size, by, 'Total');
}
function homeCal(s) {
  const ym = curYm(), n = daysIn(ym), [y, m] = ym.split('-').map(Number);
  const first = (new Date(y, m - 1, 1).getDay() + 6) % 7, tdy = today();
  const per = {}, inc = {};
  for (const r of s.subs) for (const d of subDays(r, ym)) (per[d] = per[d] || []).push(r);
  for (const r of s.incomes) for (const d of incDaysM(r, ym)) (inc[d] = inc[d] || []).push(r);
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const iso = `${ym}-${pad(d)}`, past = iso <= tdy;
    const l = past ? [] : per[d] || [], il = past ? [] : inc[d] || [];
    const day = past ? s.tx.filter((t) => t.date === iso) : [];
    const ro = day.filter((t) => t.amount < 0).reduce((a, t) => a - t.amount, 0) + l.reduce((a, r) => a + (+r.amount || 0), 0);
    const ri = day.filter((t) => t.amount > 0).reduce((a, t) => a + t.amount, 0) + il.reduce((a, r) => a + incAmt(r, ym), 0);
    cells += `<button class="hd ${iso === tdy ? 'tdy' : ''} ${iso < tdy ? 'past' : ''}" data-a="homeDay" data-d="${d}"><span>${d}</span><i>${ri ? '<u class="g"></u>' : ''}${ro ? '<u class="r"></u>' : ''}</i>${ro ? `<em>-${eur0(ro)}</em>` : ''}${ri ? `<em class="pos">+${eur0(ri)}</em>` : ''}</button>`;
  }
  return `<div class="blk hcal"><div class="blk-h"><b>${icon('calendar', 18)} ${ymLabel(ym, true).replace(/^./, (c) => c.toUpperCase())}</b><button class="chip" data-a="tab" data-t="calendrier">Ouvrir</button></div>
    <div class="cal-h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="hgrid">${cells}</div>
    <p class="hint legend"><span class="lgd in"></span> entrée <span class="lgd out"></span> dépense (passée ou prévue)</p></div>`;
}
function recapTabView() {
  const s = sp(), ym = curYm();
  const total = s.accounts.reduce((t, a) => t + accBalance(s, a), 0);
  const inM = realIncome(s, ym), outM = realExpense(s, ym), rest = inM - outM;
  const tdy = today(); const up = [];
  for (let k = 0; k < 2; k++) { const mm = addMonths(ym, k); for (const r of s.subs) for (const d of subDays(r, mm)) { const iso = `${mm}-${pad(d)}`; if (iso >= tdy) up.push({ r, iso }); } }
  up.sort((a, b) => a.iso.localeCompare(b.iso));
  return `${header('Récap')}<section class="home">
    ${alertsHtml(s)}
    <div class="hero"><div><small>Total patrimoine</small><b>${ui.hide ? '•••• €' : eur(total)}</b></div><button class="ib glassb" data-a="hide">${icon(ui.hide ? 'eye' : 'eyeoff', 18)}</button>
      <div class="hero-row"><div><small>Entrées</small><b>+${eur0(inM)}</b></div><div><small>Sorties</small><b>−${eur0(outM)}</b></div><div><small>Il te reste</small><b class="${rest < 0 ? 'badt' : ''}">${eur0(rest)}</b></div></div></div>
    ${homeCal(s)}
    <div class="blk"><div class="blk-h"><b>${icon('pie', 18)} Où partent tes revenus</b></div><p class="hint">Le cercle entier = tes revenus du mois.</p>${revenuePie(s, ym, 210)}</div>
    <div class="blk"><div class="blk-h"><b>${icon('clock', 18)} Prochains prélèvements</b><button class="chip" data-a="tab" data-t="calendrier">Voir tout</button></div>
      ${up.slice(0, 4).map(({ r, iso }) => `<div class="line">${subLogo(r, 34)}<div class="grow"><b class="ell">${esc(r.name)}</b><small>${dateLabel(iso)}</small></div><b>${eur(+r.amount)}</b></div>`).join('') || '<p class="empty">Aucun prélèvement à venir.</p>'}</div>
  </section>`;
}

function subRow(r) {
  if (isPonct(r)) return `<button class="line" data-a="subEdit" data-id="${r.id}">${subLogo(r, 36)}<div class="grow"><b class="ell">${esc(r.name)}</b><small><span class="tag p">Ponctuel</span> le ${r.date ? dateLabel(r.date) : '—'}${r.date && r.date < today() ? ' · passé' : ''}</small></div><b>${eur(+r.amount)}</b></button>`;
  const when = r.freq === 'hebdo' ? `chaque ${WD[+(r.wday ?? 1)]}` : r.freq === 'annuel' ? `le ${r.day} ${ymLabel(`2000-${pad(r.month || 1)}`, true).split(' ')[0]}` : `le ${r.day}`;
  return `<button class="line" data-a="subEdit" data-id="${r.id}">${subLogo(r, 36)}<div class="grow"><b class="ell">${esc(r.name)}</b><small>${r.end && r.end < today() ? '<span class="tag e">Terminé</span>' : '<span class="tag r">Récurrent</span>'} ${FREQ[r.freq || 'mensuel']} · ${when}${r.end ? ` · ${r.end < today() ? 'fini le' : 'dernier prélèvement avant le'} ${dateLabel(r.end)}` : ''}</small></div><b>${eur(+r.amount)}</b></button>`;
}

function calendarView(s, ym) {
  const [y, m] = ym.split('-').map(Number);
  const first = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const n = daysIn(ym);
  const per = {};
  for (const t of txOfMonth(s, ym)) per[+t.date.slice(8)] = (per[+t.date.slice(8)] || 0) + t.amount;
  const recur = {}; for (const r of s.subs) for (const dd of subDays(r, ym)) recur[dd] = true;
  const tdy = today();
  let cells = '';
  for (let i = 0; i < first; i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) {
    const v = per[d] || 0; const iso = `${ym}-${pad(d)}`;
    cells += `<button class="day ${iso === tdy ? 'tdy' : ''} ${ui.calDay === d ? 'sel' : ''}" data-a="calDay" data-d="${d}"><span>${d}</span>${v ? `<em class="${v < 0 ? 'neg' : 'pos'}">${v < 0 ? '-' : '+'}${Math.abs(v) >= 1000 ? (Math.abs(v) / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(Math.abs(v))}</em>` : recur[d] ? '<i></i>' : ''}</button>`;
  }
  const dayTx = ui.calDay ? txOfMonth(s, ym).filter((t) => +t.date.slice(8) === ui.calDay) : [];
  return `<div class="cal"><div class="cal-h">${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x) => `<span>${x}</span>`).join('')}</div><div class="cal-g">${cells}</div></div>
    <p class="hint">${icon('clock', 12)} un point = prélèvement récurrent prévu</p>
    ${ui.calDay ? `<div class="blk"><div class="blk-h"><b>${ui.calDay} ${ymLabel(ym, true)}</b></div>${dayTx.length ? dayTx.map(txLine).join('') : '<p class="empty">Aucune opération ce jour-là.</p>'}</div>` : ''}`;
}

function previsionView(s, ym) {
  const inc = incomeOfMonth(s, ym), plan = plannedTotal(s, ym), save = inc - plan;
  const spent = realExpense(s, ym), n = daysIn(ym);
  const isCur = ym === curYm(); const d = isCur ? +today().slice(8) : n;
  const projected = isCur ? Math.max(plan, (spent / Math.max(1, d)) * n) : spent || plan;
  const goalsM = s.goals.reduce((a, g) => a + (goalCalc(g).done ? 0 : goalCalc(g).monthly), 0);
  const upcoming = isCur ? s.subs.filter((r) => subDays(r, ym).some((x) => x > d)).sort((a, b) => a.day - b.day) : [];
  const months = Array.from({ length: 6 }, (_, i) => addMonths(curYm(), i));
  const saves = months.map((mm) => incomeOfMonth(s, mm) - plannedTotal(s, mm)); let cumS = 0; const cums = saves.map((v) => (cumS += v));
  const max = Math.max(1, ...cums);
  return `<div class="blk"><div class="blk-h"><b>Fin de mois estimée</b></div>
      <div class="split"><div><small>Dépenses prévues</small><b class="neg">${eur0(projected)}</b></div><div class="r"><small>Il te restera</small><b class="${inc - projected < 0 ? 'neg' : 'pos'}">${eur0(inc - projected)}</b></div></div>
      <p class="hint">${isCur ? `Au rythme actuel (${eur0(spent)} dépensés en ${d} jours).` : 'Selon ton budget prévu.'}</p></div>
    ${upcoming.length ? `<div class="blk"><div class="blk-h"><b>Prélèvements à venir ce mois</b><b>${eur0(upcoming.reduce((a, r) => a + +r.amount, 0))}</b></div>${upcoming.map((r) => `<div class="line">${catIcon('abonnements', 34)}<div><b>${esc(r.name)}</b><small>le ${r.day}</small></div><b>${eur(+r.amount)}</b></div>`).join('')}</div>` : ''}
    <div class="blk"><div class="blk-h"><b>Épargne cumulée sur 6 mois</b><b class="pos">${eur0(cums[5])}</b></div>
      <div class="bars">${months.map((mm, i) => { const v = cums[i]; return `<div class="barc"><em>${eur0(v)}</em><span style="height:${Math.max(4, (v / max) * 120)}px"></span><small>${ymShort(mm).slice(0, 3)}</small></div>`; }).join('')}</div>
      ${goalsM ? `<p class="hint">Tes objectifs demandent ${eur0(goalsM)} / mois sur les ${eur0(save)} épargnés.</p>` : ''}</div>`;
}

function objectifsView() {
  const s = sp();
  const totalM = s.goals.reduce((a, g) => a + (goalCalc(g).done ? 0 : goalCalc(g).monthly), 0);
  return `${header('Objectifs')}<section class="goals">
    ${s.goals.length ? `<div class="card gsum"><small>À mettre de côté ce mois-ci</small><b>${eur0(totalM)}</b><small>pour ${s.goals.length} objectif${s.goals.length > 1 ? 's' : ''}</small></div>` : `<div class="card center empty-g">${icon('target', 40, 1.6)}<h2>Ton premier objectif</h2><p>Voyage, voiture, épargne de sécurité… On calcule combien mettre de côté chaque mois.</p></div>`}
    ${s.goals.map((g) => { const k = goalCalc(g); const th = GOAL_THEMES.find((t) => t[0] === g.theme) || GOAL_THEMES[0];
      const bg = g.photo ? `url(${g.photo}) center/cover` : th[2];
      const reach = ymLabel(addMonths(curYm(), k.months), true);
      return `<article class="goal" style="--bg:${bg}"><div class="goal-bg"></div><div class="goal-in">
        <small class="ov">Objectif</small><h3>${esc(g.name)}</h3><b class="gold">${eur0(g.target)}</b>
        <span class="pill">${icon('calendar', 14)} ${k.done ? 'Atteint !' : `Dans ${k.months} mois`}</span>
        ${k.done ? '' : `<div class="glass"><small class="ov">À mettre de côté ce mois-ci</small><b class="gold">${eur0(k.monthly)} <small>/ mois</small></b><p>En épargnant ${eur0(k.monthly)} par mois, tu atteindras ton objectif d'ici <b>${reach}</b>.</p>
          <p class="tip">${icon('bulb', 16)}<span>Tu as déjà mis de côté <b>${eur0(g.saved)}</b>. Il te reste ${eur0(k.left)}.</span></p></div>`}
        <div class="gfoot"><b class="pct">${k.pct}%</b><small>${eur0(g.saved)} sur ${eur0(g.target)}</small></div>
        <div class="gbar"><span style="width:${k.pct}%"></span></div>
        <div class="gact"><button class="btn gold-b" data-a="addToGoal" data-id="${g.id}">${icon('plus', 16)} Ajouter de l'argent</button><button class="ib glassb" data-a="editGoal" data-id="${g.id}">${icon('edit', 18)}</button></div>
      </div></article>`; }).join('')}
    <button class="btn gold-b wide" data-a="newGoal">${icon('plus', 18)} Ajouter un objectif</button></section>`;
}

function txLine(t) {
  const s = sp(); const a = s.accounts.find((x) => x.id === t.accountId);
  return `<button class="line" data-a="editTx" data-id="${t.id}">${catIcon(t.cat, 36)}<div class="grow"><b class="ell">${esc(t.label)}</b><small>${CATS[t.cat]?.n || 'Autres'}${a ? ' · ' + esc(a.bank) : ''}${t.rec ? ' · auto' : ''}</small></div><b class="${t.amount < 0 ? '' : 'pos'}">${t.amount > 0 ? '+' : ''}${eur(t.amount)}</b></button>`;
}

function activiteView() {
  const s = sp();
  const q = ui.q.trim().toLowerCase();
  let list = s.tx.filter((t) => (ui.acc === 'all' || t.accountId === ui.acc) && (!q || t.label.toLowerCase().includes(q) || (CATS[t.cat]?.n || '').toLowerCase().includes(q)));
  list.sort((a, b) => b.date.localeCompare(a.date));
  const groups = {};
  for (const t of list.slice(0, 400)) (groups[t.date] = groups[t.date] || []).push(t);
  return `${header('Activité')}<section class="act">
    <div class="actbtns"><button class="btn soft" data-a="addTx" data-k="out">${icon('out', 18)} Dépense</button><button class="btn soft" data-a="addTx" data-k="in">${icon('in', 18)} Revenu</button><button class="btn primary" data-a="import">${icon('upload', 18)} Relevé PDF / CSV</button></div>
    <button class="subbtn" data-a="subsEdit">${icon('calendar', 20)}<div class="grow"><b>Calendrier des abonnements</b><small>${sp().subs.length} abonnement${sp().subs.length > 1 ? 's' : ''} · ${eur0(subsTotal(sp()))} / mois</small></div>${icon('right', 18)}</button>
    <label class="search">${icon('search', 18)}<input data-in="q" placeholder="Rechercher une opération" value="${esc(ui.q)}"></label>
    ${s.accounts.length ? `<div class="chips"><button class="chip ${ui.acc === 'all' ? 'on' : ''}" data-a="accF" data-id="all">Tous</button>${s.accounts.map((a) => `<button class="chip ${ui.acc === a.id ? 'on' : ''}" data-a="accF" data-id="${a.id}">${esc(a.bank)}</button>`).join('')}</div>` : ''}
    ${Object.keys(groups).length ? Object.entries(groups).map(([d, ts]) => `<div class="dgrp"><small>${dateLabel(d)}</small>${ts.map(txLine).join('')}</div>`).join('') : `<div class="card center">${icon('file', 36, 1.6)}<p>Aucune opération pour l'instant.<br>Ajoute une dépense ou importe un relevé de compte.</p></div>`}
  </section>`;
}

// ============ fenêtres (bottom sheets) ============
function modalView() {
  const m = ui.modal; if (!m) return '';
  const s = S ? sp() : { accounts: [], subs: [], incomes: [], tx: [], kind: 'perso', budgets: {}, goals: [] };
  let body = '';
  const accOpts = (sel) => `<option value="">— Aucun compte —</option>${s.accounts.map((a) => `<option value="${a.id}" ${sel === a.id ? 'selected' : ''}>${esc(a.bank)}${a.name ? ' · ' + esc(a.name) : ''}</option>`).join('')}`;
  const catChips = (sel, kind) => {
    const cats = kind === 'in' ? ['revenu', 'interets'] : [...new Set([...SPACE_CATS[s.kind], 'abonnements', 'frais', 'interets', 'autres'])];
    return `<div class="catchips">${cats.map((c) => `<button class="cc ${sel === c ? 'on' : ''}" data-a="mSet" data-f="cat" data-v="${c}" style="--c:${CATS[c].c}">${icon(CATS[c].i, 16)}<span>${CATS[c].n}</span></button>`).join('')}</div>`;
  };
  if (m.t === 'tx') {
    const d = m.d;
    body = `<h2>${m.id ? "Modifier l'opération" : d.kind === 'in' ? 'Nouveau revenu' : 'Nouvelle dépense'}</h2>
      <div class="seg2"><button class="${d.kind === 'out' ? 'on' : ''}" data-a="mSet" data-f="kind" data-v="out">Dépense</button><button class="${d.kind === 'in' ? 'on' : ''}" data-a="mSet" data-f="kind" data-v="in">Revenu</button></div>
      <label class="bigin"><input data-in="m" data-f="amount" inputmode="decimal" placeholder="0" value="${esc(d.amount)}" autofocus><span>€</span></label>
      <label class="fld"><span>Libellé</span><input data-in="m" data-f="label" maxlength="80" value="${esc(d.label)}" placeholder="Ex : Carrefour"></label>
      ${catChips(d.cat, d.kind)}
      <div class="two"><label class="fld"><span>Date</span><input type="date" data-in="m" data-f="date" value="${esc(d.date)}"></label><label class="fld"><span>Compte</span><select data-in="m" data-f="accountId">${accOpts(d.accountId)}</select></label></div>
      <div class="mact">${m.id ? `<button class="btn danger" data-a="delTx">${icon('trash', 18)}</button>` : ''}<button class="btn primary grow" data-a="saveTx">Enregistrer</button></div>`;
  } else if (m.t === 'acc') {
    const d = m.d;
    body = `<h2>${m.id ? 'Modifier la carte' : 'Ajouter une carte'}</h2>
      <div class="bcard prev" style="background:${bankStyle(d.bank)}"><div class="bc-top"><span class="bc-bank">${esc(d.bank === 'Autre' ? d.name || 'Ma banque' : d.bank)}</span></div><div class="bc-chip"></div><div class="bc-bot"><span class="bc-bal">${eur(+d.balance || 0)}</span><span class="bc-net">${esc(d.name || 'VISA')}</span></div><div class="bc-shine"></div></div>
      <label class="fld"><span>Banque</span><select data-in="m" data-f="bank">${BANKS.map(([b]) => `<option ${d.bank === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>
      <label class="fld"><span>Nom du compte</span><input data-in="m" data-f="name" maxlength="30" value="${esc(d.name)}" placeholder="Ex : Compte courant"></label>
      <label class="fld"><span>Solde actuel (€)</span><input data-in="m" data-f="balance" inputmode="decimal" value="${esc(d.balance)}" placeholder="0"></label>
      <div class="mact">${m.id ? `<button class="btn danger" data-a="delAcc">${icon('trash', 18)}</button>` : ''}<button class="btn primary grow" data-a="saveAcc">Enregistrer</button></div>`;
  } else if (m.t === 'goal') {
    const d = m.d; const k = goalCalc({ target: +d.target || 0, saved: +d.saved || 0, deadline: addMonths(curYm(), +d.months || 1) });
    body = `<h2>${m.id ? "Modifier l'objectif" : 'Nouvel objectif'}</h2>
      <div class="themes">${GOAL_THEMES.map(([id, n, g]) => `<button class="th ${d.theme === id ? 'on' : ''}" data-a="mSet" data-f="theme" data-v="${id}" style="background:${g}"><span>${n}</span></button>`).join('')}</div>
      <label class="fld"><span>Nom</span><input data-in="m" data-f="name" maxlength="40" value="${esc(d.name)}" placeholder="Ex : Voyage au Japon"></label>
      <div class="two"><label class="fld"><span>Montant visé (€)</span><input data-in="m" data-f="target" inputmode="decimal" value="${esc(d.target)}"></label><label class="fld"><span>Déjà mis de côté (€)</span><input data-in="m" data-f="saved" inputmode="decimal" value="${esc(d.saved)}"></label></div>
      <label class="fld"><span>Dans combien de mois ? <b>${d.months} mois</b></span><input type="range" min="1" max="60" data-in="m" data-f="months" value="${esc(d.months)}"></label>
      <div class="calc">${icon('spark', 18)} Il faudra mettre <b>${eur0(k.monthly)} / mois</b></div>
      <label class="fld file"><span>${icon('image', 16)} Photo (facultatif)</span><input type="file" accept="image/*" data-in="goalPhoto">${d.photo ? `<img src="${d.photo}" alt="">` : ''}</label>
      <div class="mact">${m.id ? `<button class="btn danger" data-a="delGoal">${icon('trash', 18)}</button>` : ''}<button class="btn primary grow" data-a="saveGoal" ${d.name && +d.target > 0 ? '' : 'disabled'}>Enregistrer</button></div>`;
  } else if (m.t === 'contrib') {
    body = `<h2>Ajouter à « ${esc(m.d.name)} »</h2><label class="bigin"><input data-in="m" data-f="amount" inputmode="decimal" placeholder="0" value="${esc(m.d.amount)}" autofocus><span>€</span></label>
      <div class="mact"><button class="btn primary grow" data-a="saveContrib">Ajouter</button></div>`;
  } else if (m.t === 'income') {
    const d = m.d; const pon = d.kind === 'ponct';
    body = `<h2>${m.id ? 'Modifier le revenu' : 'Nouveau revenu'}</h2>
      <div class="seg2 full two-b"><button class="${!pon ? 'on' : ''}" data-a="mSetRaw" data-f="kind" data-v="rec">${icon('reset', 14)} Récurrent</button><button class="${pon ? 'on' : ''}" data-a="mSetRaw" data-f="kind" data-v="ponct">${icon('calendar', 14)} Ponctuel (une seule fois)</button></div>
      <div class="fld"><span>Type de revenu</span></div>
      <div class="catchips">${INC_TYPES.map(([n, ic]) => `<button class="cc ${d.type === n ? 'on' : ''}" style="--c:#2E7D4F" data-a="incType" data-v="${esc(n)}">${icon(ic, 16)}<span>${esc(n)}</span></button>`).join('')}</div>
      <label class="fld"><span>Nom</span><input data-in="m" data-f="name" maxlength="40" value="${esc(d.name)}" placeholder="Ex : Vente appareil photo"></label>
      <label class="bigin sm"><input data-in="m" data-f="amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0"><span>€</span></label>
      <div class="two">${pon ? `<label class="fld"><span>Date</span><input type="date" data-in="m" data-f="date" value="${esc(d.date || today())}"></label>` : `<label class="fld"><span>Jour du mois</span><input type="number" min="1" max="31" data-in="m" data-f="day" value="${esc(d.day)}"></label>`}<label class="fld"><span>Compte</span><select data-in="m" data-f="accountId">${accOpts(d.accountId)}</select></label></div>
      ${pon ? '' : `<button class="setb" data-a="mSetRaw" data-f="variable" data-v="${d.variable ? '' : '1'}">${icon('reset', 18)} Montant variable (je le saisis chaque mois) <span class="tog ${d.variable ? 'on' : ''}"><i></i></span></button>`}
      ${pon ? '' : `<label class="fld"><span>Jusqu'au (facultatif)</span><input type="date" data-in="m" data-f="end" value="${esc(d.end || '')}"></label>`}
      <div class="mact">${m.id ? `<button class="btn danger" data-a="delIncome">${icon('trash', 18)}</button>` : ''}<button class="btn primary grow" data-a="saveIncome">Enregistrer</button></div>`;
  } else if (m.t === 'incMonth') {
    const r = s.incomes.find((x) => x.id === m.id);
    body = `<h2>${incIcon(r, 34)} ${esc(r.name)}</h2>
      <p class="hint2">Montant reçu (ou prévu) pour ce mois. Les autres mois ne changent pas.</p>
      <div class="ysel"><button class="ib" data-a="incMonthNav" data-d="-1">${icon('left', 20)}</button><b>${ymLabel(m.ym, true).replace(/^./, (c) => c.toUpperCase())}</b><button class="ib" data-a="incMonthNav" data-d="1">${icon('right', 20)}</button></div>
      <label class="bigin"><input data-in="m" data-f="v" inputmode="decimal" placeholder="0" value="${esc(m.d.v)}" autofocus><span>€</span></label>
      <p class="hint">${r.variable ? 'Revenu variable : saisis-le chaque mois.' : `Montant habituel : ${eur(+r.amount || 0)}`}</p>
      <div class="hist">${Array.from({ length: 6 }, (_, i) => addMonths(m.ym, i - 5)).map((mm) => `<div class="${mm === m.ym ? 'cur' : ''}"><small>${ymLabel(mm).split(' ')[0]}</small><b>${r.amounts && r.amounts[mm] != null ? eur0(r.amounts[mm]) : r.variable ? '—' : eur0(+r.amount || 0)}</b></div>`).join('')}</div>
      <div class="mact"><button class="btn soft" data-a="editIncome" data-id="${r.id}">${icon('settings', 16)} Réglages du revenu</button><button class="btn primary grow" data-a="saveIncMonth">Enregistrer pour ce mois</button></div>`;
  } else if (m.t === 'budget') {
    body = `<h2>${catIcon(m.c, 34)} Budget ${CATS[m.c].n}</h2><label class="bigin"><input data-in="m" data-f="v" inputmode="decimal" value="${esc(m.d.v)}" autofocus><span>€</span></label><p class="hint">Par mois</p>
      <div class="mact"><button class="btn primary grow" data-a="saveBudget">Enregistrer</button></div>`;
  } else if (m.t === 'subs') {
    body = subsCalView(s);
  } else if (m.t === 'subEdit') {
    const d = m.d;
    body = `<h2>${m.id ? "Modifier l'abonnement" : 'Nouvel abonnement'}</h2>
      <div class="catprev">${subLogo({ name: d.name || '?', color: d.color, icon: d.icon }, 60)}<b>${esc(d.name || 'Abonnement')}</b></div>
      <label class="fld"><span>Nom</span><input data-in="m" data-f="name" maxlength="40" value="${esc(d.name)}" placeholder="Ex : Netflix"></label>
      <label class="bigin sm"><input data-in="m" data-f="amount" inputmode="decimal" value="${esc(d.amount)}" placeholder="0"><span>€</span></label>
      <div class="seg2 full two-b"><button class="${d.freq !== 'ponctuel' ? 'on' : ''}" data-a="subType" data-v="rec">${icon('reset', 14)} Récurrent</button><button class="${d.freq === 'ponctuel' ? 'on' : ''}" data-a="subType" data-v="ponct">${icon('calendar', 14)} Ponctuel (une seule fois)</button></div>
      ${d.freq === 'ponctuel' ? `<div class="two"><label class="fld"><span>Date du paiement</span><input type="date" data-in="m" data-f="date" value="${esc(d.date || today())}"></label><label class="fld"><span>Compte</span><select data-in="m" data-f="accountId"><option value="">— Aucun —</option>${s.accounts.map((a) => `<option value="${a.id}" ${d.accountId === a.id ? 'selected' : ''}>${esc(a.bank)}</option>`).join('')}</select></label></div>` : `
      <label class="fld"><span>Fréquence</span><select data-in="m" data-f="freq">${Object.entries(FREQ).map(([k, v]) => `<option value="${k}" ${d.freq === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <div class="two">${d.freq === 'hebdo' ? `<label class="fld"><span>Jour de la semaine</span><select data-in="m" data-f="wday">${[1, 2, 3, 4, 5, 6, 0].map((w) => `<option value="${w}" ${+d.wday === w ? 'selected' : ''}>${WD[w]}</option>`).join('')}</select></label>` : `<label class="fld"><span>Jour du prélèvement</span><input type="number" min="1" max="31" data-in="m" data-f="day" value="${esc(d.day)}"></label>`}
        ${d.freq === 'annuel' || d.freq === 'trimestriel' ? `<label class="fld"><span>${d.freq === 'annuel' ? 'Mois' : '1er mois'}</span><select data-in="m" data-f="month">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${+d.month === i + 1 ? 'selected' : ''}>${ymLabel(`2000-${pad(i + 1)}`, true).split(' ')[0]}</option>`).join('')}</select></label>` : `<label class="fld"><span>Compte</span><select data-in="m" data-f="accountId"><option value="">— Aucun —</option>${s.accounts.map((a) => `<option value="${a.id}" ${d.accountId === a.id ? 'selected' : ''}>${esc(a.bank)}</option>`).join('')}</select></label>`}</div>
      <div class="two"><label class="fld"><span>Début (facultatif)</span><input type="date" data-in="m" data-f="start" value="${esc(d.start || '')}"></label><label class="fld"><span>Fin d'engagement</span><input type="date" data-in="m" data-f="end" value="${esc(d.end || '')}"></label></div>
      ${d.end ? (() => { let last = null; for (let k = 0; k < 400 && !last; k++) { const mm = addMonths(d.end.slice(0, 7), -k); const ds = subDays({ ...d, amount: 0, freq: d.freq, end: d.end, start: d.start }, mm); if (ds.length) last = `${mm}-${pad(ds[ds.length - 1])}`; } return `<p class="calc">${icon('check', 16)} ${last ? `Dernier prélèvement le <b>${dateLabel(last)}</b>, plus rien ensuite.` : 'Aucun prélèvement avant cette date.'}</p>`; })() : ''}`}
      <div class="fld"><span>Couleur</span></div><div class="colors">${COLORS.map((c) => `<button class="col ${d.color === c ? 'on' : ''}" style="background:${c}" data-a="mSetRaw" data-f="color" data-v="${c}"></button>`).join('')}</div>
      <div class="fld"><span>Pictogramme (facultatif)</span></div><div class="icons sm">${PICKER.map((n) => `<button class="pic ${d.icon === n ? 'on' : ''}" style="--c:${d.color || '#6A5ACD'}" data-a="mSetRaw" data-f="icon" data-v="${n}">${icon(n, 20)}</button>`).join('')}</div>
      <div class="mact">${m.id ? `<button class="btn danger" data-a="subDel">${icon('trash', 18)}</button>` : ''}<button class="btn soft" data-a="subBack">Retour</button><button class="btn primary grow" data-a="subSave">Enregistrer</button></div>`;
  } else if (m.t === 'allBudgets') {
    body = `<h2>Mes budgets mensuels</h2>${SPACE_CATS[s.kind].map((c) => `<label class="subrow">${catIcon(c, 30)}<span class="ell">${CATS[c].n}</span><input data-in="bud" data-c="${c}" inputmode="decimal" value="${esc(s.budgets[c] || '')}" placeholder="0"><span>€</span></label>`).join('')}
      <button class="addline" data-a="subsEdit">${icon('tv', 16)} Gérer les abonnements (${eur0(subsTotal(s))})</button>
      <div class="mact"><button class="btn primary grow" data-a="close">Terminé</button></div>`;
  } else if (m.t === 'import') {
    const d = m.d;
    body = `<h2>${icon('upload', 22)} Importer un relevé</h2>
      ${!d.rows ? `<p class="hint">PDF ou CSV téléchargé depuis ton espace bancaire (La Banque Postale, Qonto, Boursorama…). Le fichier est lu uniquement sur ton appareil.</p>
        <label class="fld"><span>Compte concerné</span><select data-in="m" data-f="accountId">${accOpts(d.accountId)}</select></label>
        <label class="drop">${icon('file', 34, 1.6)}<b>${d.loading ? 'Lecture en cours…' : 'Choisir un fichier PDF ou CSV'}</b><input type="file" accept=".pdf,.csv,.txt,application/pdf,text/csv" data-in="importFile"></label>
        ${d.err ? `<p class="lock-err">${esc(d.err)}</p>` : ''}`
      : `<p><b>${d.rows.length}</b> opération${d.rows.length > 1 ? 's' : ''} trouvée${d.rows.length > 1 ? 's' : ''} · ${d.rows.filter((r) => r.dup).length} déjà présente(s) · frais bancaires : <b class="neg">${eur(d.rows.filter((r) => r.cat === 'frais').reduce((a, r) => a - r.amount, 0))}</b></p>
        <div class="imp">${d.rows.map((r, i) => `<div class="impr ${r.on ? '' : 'off'}"><input type="checkbox" data-in="impOn" data-i="${i}" ${r.on ? 'checked' : ''}><div class="grow"><b class="ell">${esc(r.label)}</b><small>${dateLabel(r.date)}${r.dup ? ' · doublon' : ''}</small></div><select data-in="impCat" data-i="${i}">${[...new Set([...SPACE_CATS[s.kind], 'abonnements', 'frais', 'interets', 'autres', 'revenu', r.cat])].map((c) => `<option value="${c}" ${r.cat === c ? 'selected' : ''}>${CATS[c].n}</option>`).join('')}</select><b class="${r.amount < 0 ? '' : 'pos'}">${eur(r.amount)}</b></div>`).join('')}</div>
        <div class="mact"><button class="btn soft" data-a="impReset">Autre fichier</button><button class="btn primary grow" data-a="impSave">Importer ${d.rows.filter((r) => r.on).length} opérations</button></div>`}`;
  } else if (m.t === 'settings') {
    body = `<h2>${icon('settings', 22)} Réglages</h2>
      <div class="set"><b>Espace actuel</b><span>Budget ${S.current === 'pro' ? 'Pro' : 'Perso'}</span></div>
      <button class="setb" data-a="cats">${icon('palette', 18)} Mes catégories et pictogrammes</button>
      <button class="setb" data-a="pinToggle">${icon('lock', 18)} Code PIN à l'ouverture <span class="tog ${noPin() ? '' : 'on'}"><i></i></span></button>
      ${noPin() ? '' : `<button class="setb" data-a="changePin">${icon('key', 18)} Changer le code PIN</button>`}
      <button class="setb" data-a="notifToggle">${icon('bulb', 18)} Notifications (prélèvements, découvert) <span class="tog ${S.settings.notif ? 'on' : ''}"><i></i></span></button>
      ${S.settings.notif ? `<label class="setb">${icon('clock', 18)} Heure des notifications <select data-in="notifHour">${[7, 8, 9, 10, 12, 18, 20].map((h) => `<option value="${h}" ${+(S.settings.notifHour ?? 9) === h ? 'selected' : ''}>${h} h</option>`).join('')}</select></label>` : ''}
      <label class="setb">${icon('bulb', 18)} Alerte si un compte passe sous <select data-in="alertMin">${[0, 50, 100, 200, 300, 500].map((v) => `<option value="${v}" ${+(S.settings.alertMin || 0) === v ? 'selected' : ''}>${v} €</option>`).join('')}</select></label>
      <label class="setb">${icon('timer', 18)} Verrouillage auto <select data-in="autolock">${[1, 3, 5, 10, 30].map((v) => `<option value="${v}" ${S.settings.autolock === v ? 'selected' : ''}>${v} min</option>`).join('')}</select></label>
      <button class="setb" data-a="backup">${icon('download', 18)} ${NATIVE ? 'Envoyer une sauvegarde (vers le PC, Drive…)' : 'Sauvegarde chiffrée (export)'}</button>
      <label class="setb">${icon('upload', 18)} Restaurer une sauvegarde<input type="file" accept=".olb,.json" data-in="restore" hidden></label>
      <button class="setb" data-a="redoOb">${icon('reset', 18)} Refaire la configuration de cet espace</button>
      <button class="setb danger" data-a="wipe">${icon('trash', 18)} Tout effacer</button>
      <p class="hint">OL Budget ${APP_VERSION} · données chiffrées AES-256 sur cet appareil uniquement, sans serveur ni publicité.</p>`;
  } else if (m.t === 'cats') {
    const keys = [...new Set([...SPACE_CATS[s.kind], 'abonnements', 'frais', 'interets', 'autres', 'revenu'])];
    body = `<h2>${icon('palette', 22)} Catégories et pictogrammes</h2><p class="hint">Touche une catégorie pour changer son icône ou sa couleur.</p>
      <div class="catgrid">${keys.map((k) => `<button class="cg" data-a="catEdit" data-c="${k}">${catIcon(k, 44)}<span>${esc(CATS[k].n)}</span></button>`).join('')}
      <button class="cg" data-a="catNew"><span class="ci" style="--c:#7c5ce0;width:44px;height:44px">${icon('plus', 22)}</span><span>Nouvelle</span></button></div>`;
  } else if (m.t === 'catEdit') {
    const d = m.d;
    body = `<h2>${d.key ? 'Modifier' : 'Nouvelle catégorie'}</h2>
      <div class="catprev"><span class="ci" style="--c:${d.c};width:64px;height:64px">${icon(d.i, 32)}</span><b>${esc(d.n || 'Nom de la catégorie')}</b></div>
      <label class="fld"><span>Nom</span><input data-in="m" data-f="n" maxlength="24" value="${esc(d.n)}" ${d.custom ? '' : 'disabled'} placeholder="Ex : Vacances"></label>
      <div class="fld"><span>Couleur</span></div><div class="colors">${COLORS.map((c) => `<button class="col ${d.c === c ? 'on' : ''}" style="background:${c}" data-a="pickColor" data-v="${c}"></button>`).join('')}</div>
      <div class="fld"><span>Pictogramme</span></div><div class="icons">${PICKER.map((n) => `<button class="pic ${d.i === n ? 'on' : ''}" style="--c:${d.c}" data-a="pickIcon" data-v="${n}">${icon(n, 22)}</button>`).join('')}</div>
      <div class="mact">${d.custom && d.key ? `<button class="btn danger" data-a="catDel">${icon('trash', 18)}</button>` : ''}${!d.custom && S.catIcons?.[d.key] ? `<button class="btn soft" data-a="catReset">${icon('reset', 18)}</button>` : ''}<button class="btn primary grow" data-a="catSave">Enregistrer</button></div>`;
  } else if (m.t === 'newPin') {
    body = `<h2>${icon('key', 22)} Nouveau code PIN</h2><label class="fld"><span>Nouveau code (6 chiffres)</span><input type="password" inputmode="numeric" maxlength="6" data-in="m" data-f="p1" value="${esc(m.d.p1)}"></label>
      <label class="fld"><span>Confirmer</span><input type="password" inputmode="numeric" maxlength="6" data-in="m" data-f="p2" value="${esc(m.d.p2)}"></label>
      <div class="mact"><button class="btn primary grow" data-a="saveNewPin">Valider</button></div>`;
  } else if (m.t === 'confirm') {
    body = `<h2>${esc(m.title)}</h2><p>${esc(m.text)}</p><div class="mact"><button class="btn soft grow" data-a="close">Annuler</button><button class="btn danger grow" data-a="confirmOk">${esc(m.ok)}</button></div>`;
  }
  return `<div class="ov-bg" data-a="closeBg"></div><div class="sheetm"><div class="grab"></div><button class="ib x" data-a="close">${icon('x', 20)}</button>${body}</div>`;
}

// ============ rendu ============
function render() {
  const ae = document.activeElement;
  const focusKey = ae && ae.dataset && ae.dataset.in ? `[data-in="${ae.dataset.in}"]${ae.dataset.f ? `[data-f="${ae.dataset.f}"]` : ''}${ae.dataset.c ? `[data-c="${ae.dataset.c}"]` : ''}${ae.dataset.id ? `[data-id="${ae.dataset.id}"]` : ''}` : null;
  const caret = ae && ae.selectionStart;
  const scrollEl = document.querySelector('.sheetm');
  const mScroll = scrollEl ? scrollEl.scrollTop : 0;
  if (ui.screen !== 'app') { app.className = 'scr-lock'; app.innerHTML = pinView() + modalView(); return; }
  const s = sp();
  if (!s.onboarded) { app.className = 'scr-ob'; app.innerHTML = obView() + modalView(); }
  else {
    app.className = `scr-app tab-${ui.tab}`;
    const v = { recap: recapTabView, patrimoine: patrimoineView, budget: budgetView, objectifs: objectifsView, activite: activiteView, synthese: syntheseView, calendrier: () => `${header('Calendrier')}<section class="calpage">${alertsHtml(sp())}${subsCalView(sp(), true)}</section>` }[ui.tab]();
    app.innerHTML = `<main class="main">${v}</main>${nav()}${modalView()}`;
  }
  const sm = document.querySelector('.sheetm'); if (sm) sm.scrollTop = mScroll;
  if (focusKey) { const el = document.querySelector(focusKey); if (el) { el.focus(); try { if (caret != null) el.setSelectionRange(caret, caret); } catch {} } }
  else { const af = document.querySelector('[autofocus]'); if (af && !('ontouchstart' in window)) af.focus(); }
}

const num = (v) => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isNaN(n) ? 0 : Math.round(n * 100) / 100; };
const openM = (t, d = {}, extra = {}) => { ui.modal = { t, d, ...extra }; render(); };
const closeM = () => { ui.modal = null; render(); };

// ============ actions ============
const A = {
  pin: (e) => pinKey(e.dataset.k),
  noPinStart: () => startWithoutPin(),
  pinToggle: async () => {
    if (noPin()) { ui.modal = { t: 'newPin', d: { p1: '', p2: '' }, enable: true }; return render(); }
    const sec = randomSecret(); await V.changePin(sec, S); localStorage.setItem(NOPIN, sec); render(); toast('Code PIN désactivé : l\'appli s\'ouvre directement');
  },
  prevVault: () => { if (V.swapPrev()) { ui.pin = ''; ui.msg = ''; render(); toast('Anciennes données remises : entre leur code'); } },
  forgot: () => openConfirm('Code oublié', "Les données verrouillées de cet appareil sont mises de côté (pas effacées) et l'appli repart à zéro. Tu pourras ensuite récupérer une sauvegarde du téléphone, ou revenir aux anciennes données si tu retrouves leur code.", 'Repartir à zéro', () => { V.keepAside(); localStorage.removeItem('olb.vault'); V.resetFails(); localStorage.removeItem(NOPIN); S = null; ui.screen = 'create'; ui.modal = null; ui.pin = ''; ui.msg = ''; }),
  _unused: () => openConfirm('Code oublié', "Sans le code, les données chiffrées ne peuvent pas être lues. Tu peux tout effacer et recommencer, ou restaurer une sauvegarde après.", 'Tout effacer', () => { V.wipe(); S = null; ui.screen = 'create'; ui.modal = null; render(); }, true),
  homeDay: (e) => { ui.tab = 'calendrier'; ui.subYm = curYm(); ui.subDay = +e.dataset.d; render(); setTimeout(() => { const el = document.querySelector('.calpage .blk'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 60); },
  tab: (e) => { ui.tab = e.dataset.t; ui.modal = null; window.scrollTo(0, 0); render(); },
  space: (e) => { S.current = e.dataset.s; ui.acc = 'all'; ui.ob = { i: 0, edit: null }; commit(); },
  lock: () => doLock(),
  hide: () => { ui.hide = !ui.hide; render(); },
  settings: () => openM('settings'),
  close: closeM, closeBg: closeM,
  month: (e) => { ui.ym = addMonths(ui.ym, +e.dataset.d); ui.calDay = null; render(); },
  bsub: (e) => { ui.bsub = e.dataset.v; ui.rSel = null; render(); },
  rView: (e) => { ui.rView = e.dataset.v; ui.rSel = null; render(); },
  rYear: (e) => { ui.rYear += +e.dataset.d; render(); },
  rSel: (e) => { ui.rSel = e.dataset.k; ui.rList = 'out'; window.scrollTo(0, 0); render(); },
  rBack: () => { ui.rSel = ui.rSel && ui.rSel.length === 7 && ui.sPer === 'annee' ? ui.rSel.slice(0, 4) : null; render(); },
  sPer: (e) => { ui.sPer = e.dataset.v; ui.rSel = null; render(); },
  sNav: (e) => { if (ui.sPer === 'annee') ui.sYear += +e.dataset.d; else { ui.sYm = addMonths(ui.sYm, +e.dataset.d); ui.sYear = +ui.sYm.slice(0, 4); } render(); },
  addInterest: () => openM('tx', { kind: 'in', amount: '', label: 'Intérêts livret', cat: 'interets', date: today(), accountId: sp().accounts[0]?.id || '' }),
  // catégories & pictogrammes
  cats: () => openM('cats', {}),
  catEdit: (e) => { const k = e.dataset.c; const c = CATS[k]; openM('catEdit', { key: k, n: c.n, i: c.i, c: c.c, custom: !!c.custom }); },
  catNew: () => openM('catEdit', { key: '', n: '', i: 'spark', c: COLORS[0], custom: true }),
  pickIcon: (e) => { ui.modal.d.i = e.dataset.v; render(); },
  pickColor: (e) => { ui.modal.d.c = e.dataset.v; render(); },
  catSave: () => { const d = ui.modal.d; if (!d.n.trim()) return toast('Donne un nom'); S.cats = S.cats || []; S.catIcons = S.catIcons || {};
    if (d.custom) { if (d.key) Object.assign(S.cats.find((x) => x.key === d.key), { n: d.n.trim(), i: d.i, c: d.c }); else S.cats.push({ key: 'c' + uid(), n: d.n.trim(), i: d.i, c: d.c, space: S.current }); }
    else S.catIcons[d.key] = { i: d.i, c: d.c };
    syncCats(); ui.modal = { t: 'cats', d: {} }; commit(); toast('Catégorie enregistrée'); },
  catReset: () => { const k = ui.modal.d.key; delete S.catIcons[k]; syncCats(); ui.modal = { t: 'cats', d: {} }; commit(); },
  catDel: () => { const k = ui.modal.d.key; S.cats = S.cats.filter((x) => x.key !== k); for (const sp2 of Object.values(S.spaces)) { sp2.tx.forEach((t) => { if (t.cat === k) t.cat = 'autres'; }); delete sp2.budgets[k]; } syncCats(); ui.modal = { t: 'cats', d: {} }; commit(); },
  rList: (e) => { ui.rList = e.dataset.v; render(); },
  mode: (e) => { ui.mode = e.dataset.v; render(); },
  calDay: (e) => { ui.calDay = +e.dataset.d === ui.calDay ? null : +e.dataset.d; render(); },
  accF: (e) => { ui.acc = e.dataset.id; render(); },
  // onboarding
  obBack: () => { ui.ob.i = Math.max(0, ui.ob.i - 1); ui.ob.edit = null; render(); },
  obGo: (e) => { if (+e.dataset.i <= ui.ob.i || incomeTotal(sp()) > 0) { ui.ob.i = +e.dataset.i; ui.ob.edit = null; render(); } },
  obNext: () => { if (obSteps()[ui.ob.i] === 'income' && !incomeTotal(sp())) return; ui.ob.i = Math.min(obSteps().length - 1, ui.ob.i + 1); ui.ob.edit = null; persist(); render(); },
  obFinish: () => { const s = sp(); s.onboarded = true; s.created = curYm(); applyRecurring(s); ui.tab = s.accounts.length ? 'budget' : 'patrimoine'; commit(); toast('Espace prêt ! Ajoute maintenant tes cartes bancaires.'); },
  obSub: (e) => { const s = sp(); const n = e.dataset.n; const ex = s.subs.find((x) => x.name === n);
    if (ex && ui.ob.edit === n) { s.subs = s.subs.filter((x) => x !== ex); ui.ob.edit = null; }
    else { if (!ex) s.subs.push({ id: uid(), name: n, amount: '', day: 5 }); ui.ob.edit = n; }
    commit(); },
  obSubDone: () => { const s = sp(); const ex = s.subs.find((x) => x.name === ui.ob.edit); if (ex && !+ex.amount) s.subs = s.subs.filter((x) => x !== ex); ui.ob.edit = null; commit(); },
  obSubCustom: () => openM('subs', { name: '', amount: '' }),
  obWeekly: (e) => { const s = sp(); const c = obSteps()[ui.ob.i]; const prevW = s.weekly[c] === 'w'; const nowW = e.dataset.v === 'w';
    if (prevW !== nowW && s.budgets[c]) { /* garde la valeur mensuelle */ }
    s.weekly[c] = e.dataset.v; commit(); },
  // transactions
  addTx: (e) => { const k = e.dataset.k || 'out'; openM('tx', { kind: k, amount: '', label: '', cat: k === 'in' ? 'revenu' : SPACE_CATS[sp().kind][2], date: today(), accountId: sp().accounts[0]?.id || '' }); },
  editTx: (e) => { const t = sp().tx.find((x) => x.id === e.dataset.id); if (!t) return; openM('tx', { kind: t.amount > 0 ? 'in' : 'out', amount: String(Math.abs(t.amount)).replace('.', ','), label: t.label, cat: t.cat, date: t.date, accountId: t.accountId || '' }, { id: t.id }); },
  saveTx: () => { const m = ui.modal, d = m.d, s = sp(); const v = num(d.amount); if (!v) return toast('Indique un montant');
    if (d.kind !== 'in' && d.accountId && !m.forced) { const a = s.accounts.find((x) => x.id === d.accountId); if (a) { const old = m.id ? (s.tx.find((x) => x.id === m.id)?.amount || 0) : 0; const after = accBalance(s, a) - (m.id ? old : 0) - Math.abs(v); const seuil = +(S.settings.alertMin || 0);
      if (after < seuil) { const keep = { ...m }; ui.modal = { t: 'confirm', d: {}, title: after < 0 ? '⚠️ Attention : solde négatif' : '⚠️ Sous ton seuil d\'alerte', text: `Avec cette dépense de ${eur(Math.abs(v))}, ton compte ${a.bank} passera à ${eur(after)}.${after < 0 ? ' Tu risques des agios et des frais.' : ''} Enregistrer quand même ?`, ok: 'Enregistrer quand même', fn: () => { ui.modal = { ...keep, forced: true }; A.saveTx(); } }; return render(); } } }
    const t = { date: d.date || today(), label: (d.label || CATS[d.cat]?.n || 'Opération').trim(), amount: d.kind === 'in' ? Math.abs(v) : -Math.abs(v), cat: d.kind === 'in' ? (d.cat === 'interets' ? 'interets' : 'revenu') : d.cat === 'revenu' ? 'autres' : d.cat, accountId: d.accountId || null };
    if (m.id) Object.assign(s.tx.find((x) => x.id === m.id), t); else s.tx.push({ id: uid(), at: today(), ...t });
    ui.modal = null; commit(); toast('Opération enregistrée'); },
  delTx: () => { const s = sp(); s.tx = s.tx.filter((x) => x.id !== ui.modal.id); ui.modal = null; commit(); },
  mSet: (e) => { ui.modal.d[e.dataset.f] = e.dataset.v; if (e.dataset.f === 'kind') ui.modal.d.cat = e.dataset.v === 'in' ? 'revenu' : SPACE_CATS[sp().kind][2]; render(); },
  // comptes
  newAcc: () => openM('acc', { bank: S.current === 'pro' ? 'Qonto' : 'La Banque Postale', name: '', balance: '' }),
  editAcc: (e) => { const s = sp(); const a = s.accounts.find((x) => x.id === e.dataset.id); openM('acc', { ...a, balance: String(accBalance(s, a)).replace('.', ',') }, { id: a.id }); },
  saveAcc: () => { const m = ui.modal, s = sp(); const cur = num(m.d.balance); const a = { bank: m.d.bank, name: (m.d.name || '').trim() };
    if (m.id) { const ex = s.accounts.find((x) => x.id === m.id); ex.since = ex.since || today(); Object.assign(ex, a, { balance: Math.round((cur - linkedSum(s, ex)) * 100) / 100 }); }
    else { s.accounts.push({ id: uid(), ...a, balance: cur, since: today() }); for (const r of [...s.incomes, ...s.subs]) if (!r.accountId) r.accountId = s.accounts[0].id; }
    ui.modal = null; commit(); },
  delAcc: () => { const id = ui.modal.id; openConfirm('Supprimer cette carte ?', 'Les opérations liées sont conservées.', 'Supprimer', () => { const s = sp(); s.accounts = s.accounts.filter((x) => x.id !== id); s.tx.forEach((t) => { if (t.accountId === id) t.accountId = null; }); }); },
  // objectifs
  newGoal: () => openM('goal', { name: '', target: '', saved: '', months: 12, theme: 'voyage', photo: '' }),
  editGoal: (e) => { const g = sp().goals.find((x) => x.id === e.dataset.id); openM('goal', { ...g, months: Math.max(1, monthsBetween(curYm(), g.deadline)) }, { id: g.id }); },
  saveGoal: () => { const m = ui.modal, s = sp(); const g = { name: m.d.name.trim(), target: num(m.d.target), saved: num(m.d.saved), deadline: addMonths(curYm(), +m.d.months || 1), theme: m.d.theme, photo: m.d.photo || '' };
    if (!g.name || !g.target) return; if (m.id) Object.assign(s.goals.find((x) => x.id === m.id), g); else s.goals.push({ id: uid(), ...g });
    ui.modal = null; commit(); },
  delGoal: () => { const id = ui.modal.id; openConfirm('Supprimer cet objectif ?', '', 'Supprimer', () => { const s = sp(); s.goals = s.goals.filter((x) => x.id !== id); }); },
  addToGoal: (e) => { const g = sp().goals.find((x) => x.id === e.dataset.id); openM('contrib', { name: g.name, amount: '' }, { id: g.id }); },
  saveContrib: () => { const g = sp().goals.find((x) => x.id === ui.modal.id); const v = num(ui.modal.d.amount); if (!v) return; g.saved = Math.round((g.saved + v) * 100) / 100; ui.modal = null; commit(); toast(goalCalc(g).done ? '🎉 Objectif atteint !' : `+${eur(v)} pour ${g.name}`); },
  // revenus & budgets
  incMonth: (e) => { const r = sp().incomes.find((x) => x.id === e.dataset.id); const ym = e.dataset.ym || curYm(); const v = r.amounts && r.amounts[ym] != null ? r.amounts[ym] : r.variable ? '' : r.amount; openM('incMonth', { v: v === '' ? '' : String(v).replace('.', ',') }, { id: r.id, ym }); },
  incMonthNav: (e) => { const m = ui.modal; const r = sp().incomes.find((x) => x.id === m.id); m.ym = addMonths(m.ym, +e.dataset.d); const v = r.amounts && r.amounts[m.ym] != null ? r.amounts[m.ym] : r.variable ? '' : r.amount; m.d.v = v === '' ? '' : String(v).replace('.', ','); render(); },
  saveIncMonth: () => { const m = ui.modal, s = sp(); const r = s.incomes.find((x) => x.id === m.id); const v = num(m.d.v);
    r.amounts = r.amounts || {}; r.amounts[m.ym] = v;
    for (const t of s.tx) if (t.date.startsWith(m.ym) && t.cat === 'revenu' && (t.recId === r.id || (t.rec && !t.recId && t.label === r.name))) { t.amount = v; t.recId = r.id; }
    if (!v) s.tx = s.tx.filter((t) => !(t.date.startsWith(m.ym) && t.recId === r.id && t.amount === 0));
    s.recDone = s.recDone.filter((k) => !(k.startsWith(`${r.id}-${m.ym}`) && !s.tx.some((t) => t.recId === r.id && t.date.startsWith(m.ym))));
    ui.modal = null; commit(); toast(`${r.name} : ${eur(v)} pour ${ymLabel(m.ym, true)}`); },
  newIncome: (e) => openM('income', { name: '', amount: '', day: +today().slice(8), accountId: sp().accounts[0]?.id || '', kind: e.dataset.k === 'ponct' ? 'ponct' : 'rec', type: e.dataset.k === 'ponct' ? 'Autre' : 'Salaire', date: today(), end: '' }),
  incType: (e) => { const d = ui.modal.d; const old = d.type; d.type = e.dataset.v; if (!d.name || d.name === old) d.name = e.dataset.v; render(); },
  editIncome: (e) => { const r = sp().incomes.find((x) => x.id === e.dataset.id); openM('income', { kind: 'rec', type: '', date: today(), end: '', ...r, amount: String(r.amount).replace('.', ',') }, { id: r.id }); },
  saveIncome: () => { const m = ui.modal, s = sp(); if (!num(m.d.amount) && !(m.d.variable && m.d.kind !== 'ponct')) return toast('Indique un montant'); const r = { variable: m.d.kind !== 'ponct' && !!m.d.variable, kind: m.d.kind || 'rec', type: m.d.type || '', date: m.d.kind === 'ponct' ? (m.d.date || today()) : '', end: m.d.kind === 'ponct' ? '' : (m.d.end || ''), name: (m.d.name || m.d.type || 'Revenu').trim(), amount: num(m.d.amount), day: Math.min(31, Math.max(1, +m.d.day || 1)), accountId: m.d.accountId || null };
    if (m.id) Object.assign(s.incomes.find((x) => x.id === m.id), r); else s.incomes.push({ id: uid(), ...r }); ui.modal = null; commit(); },
  delIncome: () => { const s = sp(); s.incomes = s.incomes.filter((x) => x.id !== ui.modal.id); ui.modal = null; commit(); },
  editBudget: (e) => { const c = e.dataset.c; if (!SPACE_CATS[sp().kind].includes(c)) return; openM('budget', { v: sp().budgets[c] || '' }, { c }); },
  saveBudget: () => { sp().budgets[ui.modal.c] = num(ui.modal.d.v); ui.modal = null; commit(); },
  editAllBudgets: () => openM('allBudgets'),
  subsEdit: () => { ui.subDay = null; ui.modal = null; ui.tab = 'calendrier'; window.scrollTo(0, 0); render(); },
  subMonth: (e) => { ui.subYm = addMonths(ui.subYm, +e.dataset.d); ui.subDay = null; render(); },
  subDaySel: (e) => { ui.subDay = +e.dataset.d === ui.subDay ? null : +e.dataset.d; render(); },
  subNew: (e) => openM('subEdit', { name: '', amount: '', freq: e.dataset.k === 'ponct' ? 'ponctuel' : 'mensuel', date: today(), day: +today().slice(8), wday: 1, month: +today().slice(5, 7), accountId: sp().accounts[0]?.id || '', start: '', end: '', color: '', icon: '' }),
  subEdit: (e) => { const r = sp().subs.find((x) => x.id === e.dataset.id); openM('subEdit', { freq: 'mensuel', wday: 1, month: 1, start: '', end: '', color: '', icon: '', accountId: '', ...r, amount: String(r.amount).replace('.', ',') }, { id: r.id }); },
  subType: (e) => { const d = ui.modal.d; if (e.dataset.v === 'ponct') { if (d.freq !== 'ponctuel') d.prevFreq = d.freq; d.freq = 'ponctuel'; d.date = d.date || today(); } else d.freq = d.prevFreq && d.prevFreq !== 'ponctuel' ? d.prevFreq : 'mensuel'; render(); },
  mSetRaw: (e) => { ui.modal.d[e.dataset.f] = ui.modal.d[e.dataset.f] === e.dataset.v && e.dataset.f === 'icon' ? '' : e.dataset.v; render(); },
  subBack: () => { if (ui.tab === 'calendrier') closeM(); else openM('subs', {}); },
  subSave: () => { const m = ui.modal, d = m.d, s = sp(); if (!d.name.trim() || !num(d.amount)) return toast('Nom et montant');
    if (d.freq === 'ponctuel' && !d.date) return toast('Choisis la date');
    const r = { name: d.name.trim(), amount: num(d.amount), freq: d.freq, date: d.freq === 'ponctuel' ? d.date : '', day: Math.min(31, Math.max(1, +d.day || 1)), wday: +d.wday, month: +d.month || 1, accountId: d.accountId || null, start: d.start || '', end: d.end || '', color: d.color || '', icon: d.icon || '' };
    if (m.id) Object.assign(s.subs.find((x) => x.id === m.id), r); else s.subs.push({ id: uid(), ...r });
    ui.modal = ui.tab === 'calendrier' ? null : { t: 'subs', d: {} }; commit(); toast('Abonnement enregistré'); },
  subDel: () => { const s = sp(); s.subs = s.subs.filter((x) => x.id !== ui.modal.id); ui.modal = ui.tab === 'calendrier' ? null : { t: 'subs', d: {} }; commit(); },
  addSub: () => { const d = ui.modal.d; if (!d.name || !num(d.amount)) return toast('Nom et montant'); sp().subs.push({ id: uid(), name: d.name.trim(), amount: num(d.amount), day: 5 }); ui.modal.d = { name: '', amount: '' }; commit(); },
  delSub: (e) => { const s = sp(); s.subs = s.subs.filter((x) => x.id !== e.dataset.id); commit(); },
  // import
  import: () => openM('import', { accountId: sp().accounts[0]?.id || '' }),
  impReset: () => { ui.modal.d = { accountId: ui.modal.d.accountId }; render(); },
  impSave: () => { const s = sp(); const d = ui.modal.d; let n = 0;
    for (const r of d.rows) if (r.on) { s.tx.push({ id: uid(), date: r.date, label: r.label.slice(0, 120), amount: r.amount, cat: r.cat, accountId: d.accountId || null, imp: true }); n++; }
    ui.modal = null; commit(); toast(`${n} opérations importées`); },
  // réglages
  notifToggle: async () => {
    if (S.settings.notif) { S.settings.notif = false; if (NATIVE) try { const p = await LocalNotifications.getPending(); if (p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map((n) => ({ id: n.id })) }); } catch {} persist(); render(); return; }
    const ok = await askNotifPermission(); S.settings.notif = ok; persist(); render(); toast(ok ? 'Notifications activées' : "Autorise les notifications dans les réglages du téléphone"); if (ok) scheduleNotifs(); },
  changePin: () => openM('newPin', { p1: '', p2: '' }),
  saveNewPin: async () => { const { p1, p2 } = ui.modal.d; if (!/^\d{6}$/.test(p1)) return toast('6 chiffres'); if (p1 !== p2) return toast('Les codes ne correspondent pas'); await V.changePin(p1, S); localStorage.removeItem(NOPIN); ui.modal = null; render(); toast('Code PIN activé'); },
  backup: async () => {
    if (NATIVE) {
      try {
        const name = `ol-budget-sauvegarde-${today()}.olb`;
        await Filesystem.writeFile({ path: name, data: V.exportVault(), directory: Directory.Cache, encoding: Encoding.UTF8 });
        const { uri } = await Filesystem.getUri({ path: name, directory: Directory.Cache });
        await Share.share({ title: 'Sauvegarde OL Budget', text: 'Sauvegarde chiffrée OL Budget (à ouvrir avec ton code)', files: [uri], dialogTitle: 'Envoyer la sauvegarde' });
      } catch (e) { if (!/cancel/i.test(String(e))) toast('Envoi impossible : ' + (e.message || e)); }
      return;
    } const blob = new Blob([V.exportVault()], { type: 'application/octet-stream' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ol-budget-sauvegarde-${today()}.olb`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Sauvegarde chiffrée téléchargée'); },
  redoOb: () => { sp().onboarded = false; ui.ob = { i: 0, edit: null }; ui.modal = null; commit(); },
  wipe: () => openConfirm('Tout effacer ?', 'Toutes les données des espaces Perso et Pro seront supprimées de cet appareil.', 'Tout effacer', () => { V.wipe(); S = null; ui.screen = 'create'; ui.modal = null; }, true),
  confirmOk: () => { const f = ui.modal.fn; ui.modal = null; f(); if (S) commit(); else render(); },
};
function openConfirm(title, text, ok, fn) { ui.modal = { t: 'confirm', title, text, ok, fn, d: {} }; render(); }

const INPUTS = {
  obIncome: (el) => { const s = sp(); if (!s.incomes[0]) s.incomes.push({ id: uid(), name: s.kind === 'pro' ? "Chiffre d'affaires" : 'Salaire', amount: 0, day: 1 }); s.incomes[0].amount = num(el.value); persist(); softRender(); },
  obIncomeDay: (el) => { sp().incomes[0] && (sp().incomes[0].day = +el.value); persist(); },
  obSubAmt: (el) => { const ex = sp().subs.find((x) => x.name === ui.ob.edit); if (ex) ex.amount = num(el.value); persist(); softRender(); },
  obCat: (el) => { const s = sp(); const c = el.dataset.c; const v = num(el.value); s.budgets[c] = s.weekly[c] === 'w' ? Math.round((v * 52) / 12) : v; persist(); softRender(); },
  m: (el) => { ui.modal.d[el.dataset.f] = el.value; if ((['bank', 'months', 'target', 'saved', 'name', 'balance'].includes(el.dataset.f) && ['acc', 'goal'].includes(ui.modal.t)) || ui.modal.t === 'catEdit' || (ui.modal.t === 'subEdit' && ['name', 'freq', 'end', 'day', 'month', 'wday', 'start'].includes(el.dataset.f))) softRender(); },
  q: (el) => { ui.q = el.value; softRender(); },
  autolock: (el) => { S.settings.autolock = +el.value; persist(); },
  alertMin: (el) => { S.settings.alertMin = +el.value; persist(); scheduleNotifs(); },
  notifHour: (el) => { S.settings.notifHour = +el.value; persist(); scheduleNotifs(); },
  bud: (el) => { sp().budgets[el.dataset.c] = num(el.value); persist(); },
  subAmt: (el) => { const r = sp().subs.find((x) => x.id === el.dataset.id); r.amount = num(el.value); persist(); },
  subDay: (el) => { const r = sp().subs.find((x) => x.id === el.dataset.id); r.day = Math.min(31, Math.max(1, +el.value || 1)); persist(); },
  impOn: (el) => { ui.modal.d.rows[+el.dataset.i].on = el.checked; render(); },
  impCat: (el) => { ui.modal.d.rows[+el.dataset.i].cat = el.value; },
  importFile: async (el) => {
    const f = el.files[0]; if (!f) return;
    if (f.size > 25 * 1024 * 1024) { ui.modal.d.err = 'Fichier trop lourd (max 25 Mo)'; return render(); }
    ui.modal.d.loading = true; ui.modal.d.err = ''; render();
    try {
      const { parseFile, guessCategory } = await import('./importer.js');
      const rows = await parseFile(f);
      if (!rows.length) throw new Error("Aucune opération reconnue dans ce fichier. Essaie l'export CSV de ta banque.");
      const s = sp(); const key = (t) => `${t.date}|${Math.round(t.amount * 100)}|${t.label.toLowerCase().slice(0, 18)}`;
      const existing = new Set(s.tx.map(key));
      ui.modal.d.rows = rows.map((r) => { const dup = existing.has(key(r)); return { ...r, cat: guessCategory(r.label, r.amount), dup, on: !dup }; });
    } catch (err) { ui.modal.d.err = err.message || 'Lecture impossible'; }
    ui.modal.d.loading = false; render();
  },
  goalPhoto: (el) => { const f = el.files[0]; if (!f) return; const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => { const c = document.createElement('canvas'); const sc = Math.min(1, 720 / img.width); c.width = img.width * sc; c.height = img.height * sc; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ui.modal.d.photo = c.toDataURL('image/jpeg', 0.72); URL.revokeObjectURL(url); render(); };
    img.src = url; },
  restoreLock: (el) => { const f = el.files[0]; if (!f) return; f.text().then((t) => { try { const o = JSON.parse(t); if (!o.salt || !o.iv || !o.ct) throw new Error('Ce fichier n\'est pas une sauvegarde OL Budget'); V.keepAside(); V.importVault(t); V.resetFails(); localStorage.removeItem(NOPIN); ui.pin = ''; ui.msg = ''; ui.screen = 'unlock'; render(); toast('Sauvegarde chargée : entre le code de cette sauvegarde (celui du téléphone)'); } catch (e) { toast(e.message || 'Fichier illisible'); } }); },
  restore: (el) => { const f = el.files[0]; if (!f) return; f.text().then((t) => { try { V.keepAside(); V.importVault(t); localStorage.removeItem(NOPIN); S = null; ui.modal = null; ui.screen = 'unlock'; render(); toast('Sauvegarde restaurée : entre le code PIN de cette sauvegarde'); } catch (e) { toast(e.message); } }); },
};
let rT = null; const softRender = () => { clearTimeout(rT); rT = setTimeout(render, 120); };

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || el.disabled) return;
  const f = A[el.dataset.a]; if (f) { e.preventDefault(); f(el); }
});
app.addEventListener('input', (e) => { const el = e.target; if (el.dataset.in && INPUTS[el.dataset.in] && el.type !== 'file' && el.type !== 'checkbox' && el.tagName !== 'SELECT') INPUTS[el.dataset.in](el); });
app.addEventListener('change', (e) => { const el = e.target; if (el.dataset.in && INPUTS[el.dataset.in] && (el.type === 'file' || el.type === 'checkbox' || el.tagName === 'SELECT')) INPUTS[el.dataset.in](el); });
document.addEventListener('keydown', (e) => {
  const dg = /^(Digit|Numpad)([0-9])$/.exec(e.code || '');
  const digit = /^[0-9]$/.test(e.key) ? e.key : dg ? dg[2] : null;
  if (ui.screen !== 'app' && digit && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); if (!e.repeat) pinKey(digit); }
  else if (ui.screen !== 'app' && e.key === 'Backspace') pinKey('del');
  else if (e.key === 'Escape' && ui.modal) closeM();
});

// ============ verrouillage automatique ============
function doLock() { if (!S || noPin()) return; V.save(S); V.lock(); S = null; syncCats(); ui.modal = null; ui.screen = 'unlock'; ui.pin = ''; render(); }
let hiddenAt = 0, lastAct = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (S) V.save(S); }
  else if (S && Date.now() - hiddenAt > S.settings.autolock * 60000) doLock();
});
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
setInterval(() => { if (S && Date.now() - lastAct > S.settings.autolock * 60000) doLock(); }, 15000);
window.addEventListener('beforeunload', () => { if (S) V.save(S); });

render();
autoOpen().catch(() => {});
if (V.lockState().until > Date.now()) tick();
