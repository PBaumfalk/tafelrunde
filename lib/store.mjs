// Dateibasierter Speicher. Jede Sitzung ist eine JSON-Datei; Schreiben ist atomar
// (temporäre Datei + rename), damit ein Absturz nie eine halbe Sitzung hinterlässt.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export function createStore(dataDir) {
  const sessionsDir = path.join(dataDir, 'sessions');
  fs.mkdirSync(sessionsDir, { recursive: true });

  function writeJson(file, obj) {
    const tmp = `${file}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
    fs.renameSync(tmp, file);
  }
  function readJson(file, fallback) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
  }
  const deleted = new Set();
  const sessionFile = (id) => {
    if (!/^[a-z0-9-]{6,64}$/.test(id)) throw new Error('Ungültige Sitzungs-ID');
    return path.join(sessionsDir, `${id}.json`);
  };

  return {
    dataDir,
    newId: () => `${new Date().toISOString().slice(0, 10)}-${crypto.randomBytes(4).toString('hex')}`,
    getSession(id) { try { return readJson(sessionFile(id), null); } catch { return null; } },
    // Gelöschte Sitzungen bleiben gelöscht, auch wenn ein laufender Schritt danach noch speichern will.
    saveSession(s) { if (deleted.has(s.id)) return; s.updatedAt = new Date().toISOString(); writeJson(sessionFile(s.id), s); },
    deleteSession(id) { deleted.add(id); fs.rmSync(sessionFile(id), { force: true }); },
    listSessions() {
      return fs.readdirSync(sessionsDir).filter((f) => f.endsWith('.json'))
        .map((f) => readJson(path.join(sessionsDir, f), null)).filter(Boolean)
        .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    },
    getCouncils() { return readJson(path.join(dataDir, 'councils.json'), []); },
    saveCouncils(list) { writeJson(path.join(dataDir, 'councils.json'), list); },
    getCustomMembers() { return readJson(path.join(dataDir, 'members.json'), []); },
    saveCustomMembers(list) { writeJson(path.join(dataDir, 'members.json'), list); },
    getSettings() { return readJson(path.join(dataDir, 'settings.json'), {}); },
    saveSettings(s) { writeJson(path.join(dataDir, 'settings.json'), s); }
  };
}
