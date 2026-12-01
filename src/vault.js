// Coffre chiffré : PIN -> PBKDF2 (SHA-256, 310 000 itérations) -> AES-GCM 256 bits.
// Rien n'est stocké en clair, le PIN n'est jamais enregistré.
const KEY = 'olb.vault';
const LOCK = 'olb.lock';
const ITER = 310000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const b64 = (buf) => {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(pin, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export const hasVault = () => !!localStorage.getItem(KEY);

let session = null; // { key, salt }

export async function createVault(pin, data) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  session = { key: await deriveKey(pin, salt), salt };
  await save(data);
}

export async function unlock(pin) {
  const raw = JSON.parse(localStorage.getItem(KEY));
  const salt = unb64(raw.salt);
  const key = await deriveKey(pin, salt);
  try {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(raw.iv) }, key, unb64(raw.ct));
    session = { key, salt };
    return JSON.parse(dec.decode(pt));
  } catch {
    return null;
  }
}

export async function save(data) {
  const ses = session;
  if (!ses) return;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, ses.key, enc.encode(JSON.stringify(data)));
  localStorage.setItem(KEY, JSON.stringify({ v: 1, salt: b64(ses.salt), iv: b64(iv), ct: b64(ct) }));
}

export async function changePin(newPin, data) {
  await createVault(newPin, data);
}

export const lock = () => { session = null; };
export const exportVault = () => localStorage.getItem(KEY);
// garde les données actuelles de côté (jamais effacées) avant d'en charger d'autres
export function keepAside() {
  const cur = localStorage.getItem(KEY);
  if (cur) localStorage.setItem('olb.prev.' + Date.now(), cur);
}
export const prevKeys = () => Object.keys(localStorage).filter((k) => k.startsWith('olb.prev.')).sort();
export function swapPrev() {
  const ks = prevKeys(); if (!ks.length) return false;
  const last = ks[ks.length - 1]; const old = localStorage.getItem(last);
  keepAside(); localStorage.setItem(KEY, old); localStorage.removeItem(last); session = null; resetFails(); return true;
}
export function importVault(text) {
  const o = JSON.parse(text);
  if (!o || !o.salt || !o.iv || !o.ct) throw new Error('Fichier de sauvegarde invalide');
  localStorage.setItem(KEY, JSON.stringify(o));
  session = null;
}
export function wipe() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(LOCK);
  session = null;
}

// Anti-force brute : délai croissant après 5 échecs
export function lockState() {
  try { return JSON.parse(localStorage.getItem(LOCK)) || { fails: 0, until: 0 }; } catch { return { fails: 0, until: 0 }; }
}
export function registerFail() {
  const s = lockState();
  s.fails += 1;
  if (s.fails >= 5) s.until = Date.now() + Math.min(30000 * 2 ** (s.fails - 5), 3600000);
  localStorage.setItem(LOCK, JSON.stringify(s));
  return s;
}
export const resetFails = () => localStorage.setItem(LOCK, JSON.stringify({ fails: 0, until: 0 }));
