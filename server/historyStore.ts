import express from 'express';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

function ensureSessionsFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(SESSIONS_FILE)) {
    fs.writeFileSync(SESSIONS_FILE, '[]', 'utf8');
  }
}

export function registerSessionRoutes(app: express.Application) {
  app.get('/api/sessions', (_req, res) => {
    try {
      ensureSessionsFile();
      const data = JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf8'));
      res.json({ sessions: Array.isArray(data) ? data : [] });
    } catch {
      res.json({ sessions: [] });
    }
  });

  app.post('/api/sessions', (req, res) => {
    try {
      ensureSessionsFile();
      const { sessions } = req.body as { sessions?: unknown[] };
      if (!Array.isArray(sessions)) {
        res.status(400).json({ error: 'Invalid sessions payload' });
        return;
      }
      fs.writeFileSync(SESSIONS_FILE, JSON.stringify(sessions.slice(0, 100), null, 2), 'utf8');
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to save sessions' });
    }
  });
}
