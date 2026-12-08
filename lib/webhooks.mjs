// Webhooks: Die Tafelrunde meldet sich bei einer Adresse, sobald ein Beschluss steht, der Vorsitz
// eine Rückfrage hat oder eine Beratung anhält. Einmal je Ereignis, signiert mit HMAC-SHA256.
import crypto from 'node:crypto';
import { consultationView } from './views.mjs';

export const WEBHOOK_EVENTS = { beschluss: 'Beschluss steht', rueckfrage: 'Rückfrage des Vorsitzes', angehalten: 'Beratung angehalten oder unterbrochen' };

export function listHooks(store) {
  return (store.getSettings().webhooks || []).map(({ secret, ...h }) => ({ ...h, secretHint: `${secret.slice(0, 8)}…` }));
}

export function addHook(store, { url, events, name } = {}) {
  let u;
  try { u = new URL(String(url || '')); } catch { throw Object.assign(new Error('Bitte eine vollständige Adresse angeben, z. B. https://hook.eu2.make.com/…'), { statusCode: 400 }); }
  if (!['http:', 'https:'].includes(u.protocol)) throw Object.assign(new Error('Nur http- und https-Adressen.'), { statusCode: 400 });
  const ev = (Array.isArray(events) ? events : ['beschluss']).filter((e) => e in WEBHOOK_EVENTS);
  if (!ev.length) throw Object.assign(new Error('Mindestens ein Ereignis wählen.'), { statusCode: 400 });
  const settings = store.getSettings();
  const hooks = settings.webhooks || [];
  if (hooks.length >= 10) throw Object.assign(new Error('Höchstens 10 Webhooks.'), { statusCode: 400 });
  const hook = { id: `w${Date.now().toString(36)}`, name: String(name || u.host).slice(0, 60), url: u.href, events: ev, secret: `whsec_${crypto.randomBytes(18).toString('base64url')}`, createdAt: new Date().toISOString(), lastAt: '', lastStatus: '' };
  settings.webhooks = [...hooks, hook];
  store.saveSettings(settings);
  return hook; // Geheimnis einmal vollständig zurück
}

export function removeHook(store, id) {
  const settings = store.getSettings();
  settings.webhooks = (settings.webhooks || []).filter((h) => h.id !== id);
  store.saveSettings(settings);
}

const sign = (secret, body) => `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;

export function createWebhooks({ store, orch, baseUrl = () => '', fetchImpl = globalThis.fetch, retryMs = [5000, 30000] }) {
  const inflight = new Set();

  function record(id, status) {
    const settings = store.getSettings();
    const h = (settings.webhooks || []).find((x) => x.id === id);
    if (!h) return;
    h.lastAt = new Date().toISOString();
    h.lastStatus = String(status);
    store.saveSettings(settings);
  }

  async function deliver(hook, payload, attempt = 0) {
    const body = JSON.stringify(payload);
    let status;
    try {
      const res = await fetchImpl(hook.url, {
        method: 'POST', body, signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Tafelrunde-Webhook', 'X-Tafelrunde-Event': payload.event, 'X-Tafelrunde-Delivery': payload.delivery, 'X-Tafelrunde-Signature': sign(hook.secret, body) }
      });
      status = res.status;
      if (res.ok) return record(hook.id, status);
    } catch (e) { status = e.name === 'TimeoutError' ? 'Zeitüberschreitung' : (e.cause?.code === 'ECONNREFUSED' || e.message === 'fetch failed' ? 'nicht erreichbar' : (e.cause?.code || e.message)); }
    record(hook.id, status);
    if (attempt < retryMs.length) setTimeout(() => deliver(hook, payload, attempt + 1), retryMs[attempt]).unref?.();
  }

  // Welches Ereignis liegt vor? Liefert [Ereignis, eindeutiger Schlüssel, Zeitpunkt] oder null.
  function eventOf(s) {
    if (s.status === 'beschlossen' && s.decision) {
      const d = s.events.filter((e) => e.type === 'decision').pop();
      return ['beschluss', `beschluss:${(s.decisions || []).length || 1}:${d?.id}`, d?.at];
    }
    if (s.status === 'wartet') {
      const q = s.events.filter((e) => e.type === 'question' && !e.data.resolved).pop();
      return q ? ['rueckfrage', `rueckfrage:${q.id}`, q.at] : null;
    }
    if ((s.status === 'angehalten' || s.status === 'unterbrochen') && s.error) return ['angehalten', `angehalten:${s.seq}:${s.status}`, s.updatedAt];
    return null;
  }

  function onUpdate(s) {
    if (s.example || orch.isRunning(s.id)) return; // erst melden, wenn die Beratung ruht (inkl. Minderheitsvotum)
    const hooks = (store.getSettings().webhooks || []);
    if (!hooks.length) return;
    const ev = eventOf(s);
    if (!ev) return;
    const [event, key, at] = ev;
    const settings = store.getSettings();
    const sent = settings.webhookSent || {};
    const targets = hooks.filter((h) => h.events.includes(event) && (!at || at >= h.createdAt) && !(sent[h.id] || []).includes(`${s.id}|${key}`) && !inflight.has(`${h.id}|${s.id}|${key}`));
    if (!targets.length) return;
    for (const h of targets) {
      inflight.add(`${h.id}|${s.id}|${key}`);
      sent[h.id] = [...(sent[h.id] || []), `${s.id}|${key}`].slice(-300);
    }
    settings.webhookSent = sent;
    store.saveSettings(settings);
    const base = baseUrl();
    const payload = { event, label: WEBHOOK_EVENTS[event], delivery: crypto.randomUUID(), sentAt: new Date().toISOString(), consultation: consultationView(s, { running: false, baseUrl: base }) };
    for (const h of targets) deliver(h, payload).finally(() => inflight.delete(`${h.id}|${s.id}|${key}`));
  }

  orch.on('update', onUpdate);

  async function test(id) {
    const h = (store.getSettings().webhooks || []).find((x) => x.id === id);
    if (!h) throw Object.assign(new Error('Diesen Webhook gibt es nicht.'), { statusCode: 404 });
    const payload = { event: 'test', label: 'Testnachricht', delivery: crypto.randomUUID(), sentAt: new Date().toISOString(), consultation: null };
    const body = JSON.stringify(payload);
    try {
      const res = await fetchImpl(h.url, { method: 'POST', body, signal: AbortSignal.timeout(10000), headers: { 'Content-Type': 'application/json', 'User-Agent': 'Tafelrunde-Webhook', 'X-Tafelrunde-Event': 'test', 'X-Tafelrunde-Delivery': payload.delivery, 'X-Tafelrunde-Signature': sign(h.secret, body) } });
      record(h.id, res.status);
      return { ok: res.ok, status: res.status };
    } catch (e) {
      const status = e.name === 'TimeoutError' ? 'Zeitüberschreitung' : (e.cause?.code === 'ECONNREFUSED' || e.message === 'fetch failed' ? 'nicht erreichbar' : (e.cause?.code || e.message));
      record(h.id, status);
      return { ok: false, status };
    }
  }

  return { test, stop: () => orch.off('update', onUpdate) };
}
