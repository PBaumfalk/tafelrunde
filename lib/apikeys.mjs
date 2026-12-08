// API-Schlüssel für REST-API und MCP. Gespeichert wird nur der SHA-256-Hash in data/settings.json;
// den Schlüssel selbst sieht man genau einmal, beim Erzeugen.
import crypto from 'node:crypto';

const hash = (t) => crypto.createHash('sha256').update(t).digest('hex');

export function listKeys(store) {
  return (store.getSettings().apiKeys || []).map(({ id, name, hint, scope, createdAt, lastUsedAt }) => ({ id, name, hint, scope: scope === 'lesen' ? 'lesen' : 'voll', createdAt, lastUsedAt: lastUsedAt || '' }));
}

// scope: 'voll' (starten, eingreifen, Protokoll) oder 'lesen' (nur abrufen, löst keine Kosten aus)
export function createKey(store, name, scope = 'voll') {
  const settings = store.getSettings();
  const keys = settings.apiKeys || [];
  if (keys.length >= 20) throw Object.assign(new Error('Höchstens 20 Schlüssel. Löschen Sie einen alten.'), { statusCode: 400 });
  const secret = `tr_${crypto.randomBytes(24).toString('base64url')}`;
  const entry = { id: `k${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`, name: String(name || 'Schlüssel').trim().slice(0, 60) || 'Schlüssel', hint: `${secret.slice(0, 6)}…${secret.slice(-4)}`, hash: hash(secret), scope: scope === 'lesen' ? 'lesen' : 'voll', createdAt: new Date().toISOString() };
  settings.apiKeys = [...keys, entry];
  store.saveSettings(settings);
  return { key: secret, ...listKeys(store).find((k) => k.id === entry.id) };
}

export function revokeKey(store, id) {
  const settings = store.getSettings();
  settings.apiKeys = (settings.apiKeys || []).filter((k) => k.id !== id);
  store.saveSettings(settings);
}

// Prüft „Authorization: Bearer tr_…“ (oder X-API-Key). Gibt den Schlüsseleintrag zurück oder null.
const lastWrite = new Map();
export function verifyRequest(store, req) {
  const auth = String(req.headers.authorization || '');
  const token = (auth.match(/^Bearer\s+(\S+)$/i)?.[1] || String(req.headers['x-api-key'] || '')).trim();
  if (!token.startsWith('tr_')) return null;
  const h = hash(token);
  const settings = store.getSettings();
  const k = (settings.apiKeys || []).find((x) => x.hash.length === h.length && crypto.timingSafeEqual(Buffer.from(x.hash), Buffer.from(h)));
  if (!k) return null;
  const now = Date.now();
  if (now - (lastWrite.get(k.id) || 0) > 60000) {
    lastWrite.set(k.id, now);
    k.lastUsedAt = new Date(now).toISOString();
    store.saveSettings(settings);
  }
  return { ...k, scope: k.scope === 'lesen' ? 'lesen' : 'voll' };
}
