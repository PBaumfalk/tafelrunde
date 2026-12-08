// REST-API /api/v1: für Skripte, Automationen und andere Programme. Immer mit API-Schlüssel.
import { figureView, consultationView, sessionListItem, decisionDocument } from './views.mjs';
import { ApiError } from './core.mjs';
import { openApiSpec } from './openapi.mjs';

export function createV1({ core, store, orch, providerInfo, limitsInfo, listeners, json, readBody }) {
  const baseOf = (req) => `http://${req.headers.host || '127.0.0.1:4747'}`;
  const view = (req, s, opts = {}) => consultationView(s, { running: orch.isRunning(s.id), baseUrl: baseOf(req), ...opts });

  return async function handleV1(req, res, url, parts, key = { scope: 'voll' }) {
    const method = req.method;
    if (key.scope === 'lesen' && method !== 'GET') throw new ApiError(403, 'Dieser Schlüssel darf nur lesen. Für Starten, Einwürfe und Protokoll brauchen Sie einen Schlüssel mit vollem Zugriff.');
    const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
    const q = (k) => url.searchParams.get(k);
    const [a, id, sub] = parts;

    if (!a && method === 'GET') {
      return json(res, 200, { name: 'Tafelrunde', version: 'v1', scope: key.scope, provider: providerInfo(), limits: limitsInfo(), openapi: `${baseOf(req)}/api/v1/openapi.json`, mcp: `${baseOf(req)}/mcp` });
    }
    if (a === 'figures' && method === 'GET') {
      if (id) {
        const hit = core.searchFigures({ q: '', limit: 1000 }).figures.find((m) => m.id === id);
        if (!hit) throw new ApiError(404, 'Diese Figur gibt es nicht.');
        return json(res, 200, { figure: { ...figureView(hit), notices: hit.notices, convincedBy: hit.convinced_by, underestimates: hit.underestimates, changesMind: hit.changes_mind, sample: hit.sample } });
      }
      const r = core.searchFigures({ q: q('q') || '', group: q('group') || '', kind: q('kind') || '', limit: q('limit') });
      return json(res, 200, { total: r.total, figures: r.figures.map(figureView) });
    }
    if (a === 'councils' && method === 'GET') {
      return json(res, 200, { councils: store.getCouncils().map((c) => ({ id: c.id, name: c.name, members: c.members.map((m) => ({ id: m.id, name: m.name })) })) });
    }
    if (a === 'councils' && method === 'POST') {
      const c = core.saveCouncil(body);
      return json(res, 201, { council: { id: c.id, name: c.name, members: c.members.map((m) => ({ id: m.id, name: m.name })) } });
    }
    if (a === 'cast' && method === 'POST') {
      const r = await core.castProposal(body);
      return json(res, 200, { reading: r.reading, seats: r.seats.map((x) => ({ ...figureView(x.member), contribution: x.contribution, fromLibrary: x.fromLibrary })), costUsd: r.costUsd, similar: core.similarTo(body.question) });
    }
    if (a === 'similar' && method === 'GET') return json(res, 200, { similar: core.similarTo(q('q') || '') });
    if (a === 'reviews' && method === 'GET') {
      return json(res, 200, { reviews: core.dueReviews({ days: q('days') }).map(({ session: s, overdue }) => ({ ...sessionListItem(s), overdue, url: `${baseOf(req)}/#/s/${encodeURIComponent(s.id)}/rueckblick`, decided: s.journal?.decided || '', firstStep: s.decision?.first_step || '', reviewSignals: s.decision?.review?.signals || [] })) });
    }
    if (a === 'estimate' && method === 'GET') {
      return json(res, 200, { estimate: core.estimate({ members: q('members'), rounds: q('rounds') }) });
    }
    if (a === 'consultations') {
      if (!id && method === 'GET') {
        return json(res, 200, { consultations: core.listSessions({ q: q('q') || '', limit: q('limit') }).map((h) => sessionListItem(h.session, h.where ? { where: h.where, snippet: h.snippet } : {})) });
      }
      if (!id && method === 'POST') {
        const s = core.startSession({ ...body, via: 'api' });
        return json(res, 201, { consultation: view(req, s), similar: core.similarTo(s.question, { exclude: s.id }) });
      }
      if (id && !sub && method === 'GET') {
        const s = core.getSession(id);
        const since = q('since');
        return json(res, 200, { consultation: view(req, s, { transcript: q('transcript') === '1' || q('transcript') === 'true', since: since != null ? Number(since) || 0 : null }) });
      }
      if (id && !sub && method === 'DELETE') return json(res, 200, core.deleteSession(id));
      if (sub === 'export' && method === 'GET') {
        const s = core.getSession(id);
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `inline; filename="${s.id}.md"`, 'Cache-Control': 'no-store' });
        return res.end(decisionDocument(s, { transcript: q('transcript') === '1' || q('transcript') === 'true', baseUrl: baseOf(req) }));
      }
      if (sub === 'wait' && method === 'GET') {
        const since = Number(q('since')) || 0;
        const s = await core.waitFor(id, since, (Number(q('timeout')) || 25) * 1000);
        return json(res, 200, { consultation: view(req, s, { since }) });
      }
      if (sub === 'events' && method === 'GET') {
        const s = core.getSession(id);
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
        const send = (x) => res.write(`data: ${JSON.stringify(view(req, x, { since: Number(q('since')) || 0 }))}\n\n`);
        send(s);
        if (s.example) return res.end();
        const on = (x) => { if (x.id === s.id) send(x); };
        orch.on('update', on);
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        req.on('close', () => { clearInterval(ping); orch.off('update', on); });
        return;
      }
      if (sub === 'input' && method === 'POST') return json(res, 200, { event: core.addInput(id, body) });
      if (sub === 'command' && method === 'POST') return json(res, 200, core.command(id, body));
      if (sub === 'journal' && method === 'POST') return json(res, 200, { journal: core.updateJournal(id, body) });
    }
    throw new ApiError(404, 'Unbekannter Endpunkt. Übersicht: GET /api/v1/openapi.json');
  };
}

export { openApiSpec };
