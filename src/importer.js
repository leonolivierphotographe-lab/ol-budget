// Import de relevés bancaires : PDF (lecture du texte) et CSV (toutes banques FR courantes, Qonto…)
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const INTERETS = /(int[eé]r[eê]ts?|agios|r[eé]mun[eé]ration (livret|compte)|\bint\.? (cr[eé]d|d[eé]b)|capitalisation)/i;
const RULES = [
  ['frais', /\b(frais|cotis|cotisation|commission|com(\.|mission)? interv|tenue de compte|option|forfait|carte .*annuel|incident|rejet|lettre d'information|pack|formule de compte)\b/i],
  ['abonnements', /(netflix|spotify|deezer|disney|canal|prime video|amazon prime|youtube|apple\.com|icloud|google (one|storage)|onlyfans|tinder|bumble|snapchat|duolingo|basic.?fit|fitness park|strava|hbo|max\b|paramount|crunchyroll|adobe|microsoft|chatgpt|openai|claude|anthropic|free mobile|sfr|orange|bouygues|sosh|red by)/i],
  ['courses', /(carrefour|leclerc|auchan|lidl|aldi|intermarch|super u|hyper u|monoprix|franprix|casino|picard|g20|cora|match|netto|grand frais|biocoop|naturalia|carrefour city)/i],
  ['restaurants', /(mcdo|mc donald|burger king|kfc|quick|subway|uber ?eats|deliveroo|just ?eat|restaurant|resto|brasserie|pizza|sushi|kebab|starbucks|boulangerie|cafe|caf[eé]|bar )/i],
  ['transport', /(sncf|ratp|navigo|uber(?! ?eats)|bolt|heetch|blablacar|total|esso|shell|bp |avia|carburant|station|p[eé]age|vinci|sanef|parking|indigo|ouigo|air france|easyjet|ryanair|transavia|lime|free2move)/i],
  ['logement', /(loyer|edf|engie|total ?energies|eau|veolia|suez|assurance hab|syndic|copro|habitation|maif|macif|matmut|gmf|axa|allianz|internet|box)/i],
  ['sante', /(pharmacie|m[eé]decin|docteur|dentiste|opticien|mutuelle|doctolib|kin[eé]|laboratoire|h[oô]pital|cpam)/i],
  ['shopping', /(amazon|zalando|shein|temu|zara|h&m|primark|fnac|darty|boulanger|ikea|decathlon|action|kiabi|sephora|nocibe|leroy merlin|castorama|cdiscount|vinted|aliexpress|apple store|asos|nike|adidas)/i],
  ['loisirs', /(cin[eé]ma|ugc|path[eé]|gaumont|steam|playstation|xbox|nintendo|fnac spectacle|ticketmaster|concert|mus[eé]e|bowling|parc)/i],
];
const INCOME = /(salaire|paie|virement (re[cç]u|de |sepa re[cç]u)|vir(ement)? (inst )?re[cç]u|remboursement|rembt|caf\b|pole emploi|france travail|prime|avoir|vir sepa de|dep[oô]t|versement)/i;

export function guessCategory(label, amount) {
  if (INTERETS.test(label)) return 'interets';
  if (amount > 0) return 'revenu';
  for (const [cat, re] of RULES) if (re.test(label)) return cat;
  if (/(retrait|dab)/i.test(label)) return 'autres';
  return 'autres';
}

// ---------- utilitaires ----------
const MONTHS = { janv: 1, jan: 1, fevr: 2, fev: 2, mars: 3, mar: 3, avr: 4, avril: 4, mai: 5, juin: 6, juil: 7, aout: 8, sept: 9, sep: 9, oct: 10, nov: 11, dec: 12 };

export function parseAmount(s) {
  if (s == null) return NaN;
  let t = String(s).replace(/ | /g, ' ').replace(/€|eur(os)?/gi, '').trim();
  let neg = /^-|-$|^\(.*\)$/.test(t) || /\bdebit\b/i.test(t);
  t = t.replace(/[()+\-\s]/g, '').replace(/[a-z]/gi, '');
  if (!t) return NaN;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else if (/\.\d{1,2}$/.test(t)) t = t.replace(/,/g, '');
  else t = t.replace(/[.,]/g, '');
  const n = parseFloat(t);
  return isNaN(n) ? NaN : neg ? -n : n;
}

export function parseDate(s, fallbackYear) {
  if (!s) return null;
  s = String(s).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : fallbackYear;
    if (y < 100) y += 2000;
    return iso(y, +m[2], +m[1]);
  }
  m = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/^(\d{1,2})\s+([a-z]+)\.?\s*(\d{4})?/);
  if (m && MONTHS[m[2]]) return iso(m[3] ? +m[3] : fallbackYear, MONTHS[m[2]], +m[1]);
  return null;
}
const iso = (y, mo, d) => (mo < 1 || mo > 12 || d < 1 || d > 31 ? null : `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`);

// ---------- CSV ----------
function splitCsv(text) {
  const firstLines = text.split(/\r?\n/).slice(0, 15).join('\n');
  const counts = [';', ',', '\t'].map((c) => [c, (firstLines.match(new RegExp(c === '\t' ? '\t' : '\\' + c, 'g')) || []).length]);
  const sep = counts.sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); rows.push(row); row = []; cur = '';
    } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

export function parseCsv(text) {
  const rows = splitCsv(text);
  const year = new Date().getFullYear();
  // repère la ligne d'en-tête
  let hi = rows.findIndex((r) => r.some((c) => /date/.test(norm(c))) && r.some((c) => /(montant|amount|debit|credit|libell|label|operation)/.test(norm(c))));
  let col = { date: 0, label: 1, amount: 2, debit: -1, credit: -1 };
  if (hi >= 0) {
    const h = rows[hi].map(norm);
    const find = (re, not) => h.findIndex((c) => re.test(c) && !(not && not.test(c)));
    col.date = find(/date( (de l'?)?operation| comptable|$| \(utc\)|)/);
    const ds = find(/^date/); if (col.date < 0) col.date = ds;
    col.label = find(/(libelle|label|description|counterparty|beneficiaire|operation|nature|detail|reference)/, /date|montant|amount/);
    col.amount = find(/(montant|amount|somme|valeur)/, /(local|currency|devise|vat|tva)/);
    if (col.amount < 0) col.amount = find(/(montant|amount)/);
    col.debit = find(/debit/);
    col.credit = find(/credit/);
    if (col.debit >= 0 && col.debit === col.credit) { col.sens = col.debit; col.debit = -1; col.credit = -1; }
    const sensCol = h.findIndex((c) => /^(sens|type|nature de l'operation|side|debit\/credit|credit\/debit)$/.test(c));
    if (col.sens == null && sensCol >= 0) col.sens = sensCol;
    if (col.label < 0) col.label = h.findIndex((_, i) => i !== col.date && i !== col.amount && i !== col.debit && i !== col.credit);
  } else hi = -1;

  const out = [];
  for (const r of rows.slice(hi + 1)) {
    const date = parseDate(r[col.date], year);
    if (!date) continue;
    let amount = NaN;
    if (col.debit >= 0 || col.credit >= 0) {
      const d = parseAmount(r[col.debit]), c = parseAmount(r[col.credit]);
      if (!isNaN(d) && d !== 0) amount = -Math.abs(d);
      else if (!isNaN(c) && c !== 0) amount = Math.abs(c);
    }
    if (isNaN(amount) && col.amount >= 0) amount = parseAmount(r[col.amount]);
    if (!isNaN(amount) && col.sens != null && col.sens >= 0) { const sv = norm(r[col.sens]); if (/debit|sortie|depense|out|^d$|^-$/.test(sv)) amount = -Math.abs(amount); else if (/credit|entree|recette|in$|^c$|^\+$/.test(sv)) amount = Math.abs(amount); }
    if (isNaN(amount) || amount === 0) continue;
    const label = String(r[col.label] ?? '').replace(/\s+/g, ' ').trim() || 'Opération';
    out.push({ date, label, amount: Math.round(amount * 100) / 100 });
  }
  return out;
}

// ---------- PDF ----------
export async function parsePdf(arrayBuffer) {
  const doc = await pdfjs.getDocument({ data: arrayBuffer, isEvalSupported: false }).promise;
  const year = guessYear;
  let all = [];
  let yearHint = null;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = tc.items.filter((i) => i.str && i.str.trim()).map((i) => ({ s: i.str.trim(), x: i.transform[4], y: Math.round(i.transform[5]), w: i.width }));
    // colonnes Débit / Crédit
    let debitX = null, creditX = null;
    for (const it of items) {
      const n = norm(it.s);
      if (/^debits?( euros?)?$|^debit/.test(n) && debitX == null) debitX = it.x + it.w / 2;
      if (/^credits?( euros?)?$|^credit/.test(n) && creditX == null) creditX = it.x + it.w / 2;
      const ym = n.match(/\b(20\d{2})\b/);
      if (ym && !yearHint) yearHint = +ym[1];
    }
    // regroupe par lignes
    const lines = new Map();
    for (const it of items) {
      let key = [...lines.keys()].find((k) => Math.abs(k - it.y) <= 2);
      if (key == null) { key = it.y; lines.set(key, []); }
      lines.get(key).push(it);
    }
    const sorted = [...lines.entries()].sort((a, b) => b[0] - a[0]).map(([, v]) => v.sort((a, b) => a.x - b.x));
    all.push(...sorted.map((l) => ({ l, debitX, creditX })));
  }
  return extractFromLines(all, yearHint || new Date().getFullYear());
}
const guessYear = null;

function extractFromLines(lines, year) {
  const out = [];
  const amountRe = /^[-+]?\s?\d{1,3}(?:[ .  ]\d{3})*,\d{2}\s?(€)?$|^[-+]?\d+[.,]\d{2}\s?(€)?$/;
  let last = null;
  for (const { l, debitX, creditX } of lines) {
    const first = l[0].s;
    const dm = first.match(/^(\d{1,2}[\/.]\d{1,2}(?:[\/.]\d{2,4})?)/);
    const amounts = l.filter((it) => amountRe.test(it.s.replace(/\s+€$/, '€')));
    if (dm && amounts.length) {
      const date = parseDate(dm[1], year);
      if (!date) continue;
      // le montant de l'opération = l'avant-dernier si une colonne solde existe ? on prend le plus à droite parmi débit/crédit
      let amt = amounts[amounts.length - 1];
      if (debitX != null && creditX != null) {
        const cand = amounts.filter((a) => {
          const cx = a.x + a.w / 2;
          return Math.abs(cx - debitX) < 70 || Math.abs(cx - creditX) < 70;
        });
        if (cand.length) amt = cand[cand.length - 1];
      }
      let value = parseAmount(amt.s);
      if (isNaN(value)) continue;
      const labelParts = l.filter((it) => it !== amt && !amounts.includes(it)).map((it) => it.s);
      // retire la/les date(s) en tête
      let label = labelParts.join(' ').replace(/^(\d{1,2}[\/.]\d{1,2}(?:[\/.]\d{2,4})?\s*){1,2}/, '').replace(/\s+/g, ' ').trim();
      if (/^(solde|total|ancien solde|nouveau solde)/i.test(label)) continue;
      if (value > 0 && !/^[+]/.test(amt.s)) {
        if (debitX != null && creditX != null) {
          const cx = amt.x + amt.w / 2;
          value = Math.abs(cx - debitX) < Math.abs(cx - creditX) ? -value : value;
        } else value = INCOME.test(label) ? value : -value;
      }
      last = { date, label: label || 'Opération', amount: Math.round(value * 100) / 100 };
      out.push(last);
    } else if (last && !dm && !amounts.length && l.length <= 3) {
      // ligne de suite du libellé
      const extra = l.map((i) => i.s).join(' ');
      if (extra.length < 60 && !/(page|solde|total|relev)/i.test(extra)) last.label = (last.label + ' ' + extra).trim();
      last = null;
    }
  }
  return out;
}

export async function parseFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.pdf') || file.type === 'application/pdf') return parsePdf(await file.arrayBuffer());
  const buf = await file.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf);
  return parseCsv(text.replace(/^﻿/, ''));
}
