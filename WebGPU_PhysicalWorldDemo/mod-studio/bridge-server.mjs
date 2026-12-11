// mod-studio/bridge-server.mjs — Zero-Dependency Node.js Live Bridge & Static Dev Server
// Serves BOTH the WebGPU 3D Game (/) AND the Standalone Visual Mod Forge Studio (/mod-studio/)
// while watching `assets/custom/mods/*.wfmod.json` and pushing live SSE hot-reloads to all connected tabs!
// Usage: node mod-studio/bridge-server.mjs [port=8765]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CUSTOM_MODS_DIR = path.join(ROOT_DIR, 'assets', 'custom', 'mods');
fs.mkdirSync(CUSTOM_MODS_DIR, { recursive: true });

const require = createRequire(import.meta.url);
const ModAPI = require(path.join(ROOT_DIR, 'core', 'mod-api.js'));

const PORT = parseInt(process.argv[2] || process.env.PORT || '8765', 10) || 8765;
const sseClients = new Set();

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.mjs':  'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg':  'image/svg+xml',
  '.png':  'image/png',
  '.webp': 'image/webp',
  '.md':   'text/markdown; charset=utf-8',
};

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
  });
  res.end(JSON.stringify(obj, null, 2));
}

function broadcastSse(eventName, dataObj) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(dataObj)}\n\n`;
  for (const client of sseClients) {
    try { client.write(frame); } catch (_) { sseClients.delete(client); }
  }
}

function listCustomMods() {
  const list = [];
  if (!fs.existsSync(CUSTOM_MODS_DIR)) return list;
  for (const fn of fs.readdirSync(CUSTOM_MODS_DIR)) {
    if (!fn.endsWith('.json')) continue;
    const fp = path.join(CUSTOM_MODS_DIR, fn);
    try {
      const pack = JSON.parse(fs.readFileSync(fp, 'utf8'));
      const ops = ModAPI.packToOps(pack);
      const val = ModAPI.validateOps(ops);
      list.push({
        file: fn,
        relPath: `assets/custom/mods/${fn}`,
        modId: pack.modId || pack.id || fn.replace(/\.wfmod\.json$|\.json$/i, ''),
        modName: pack.modName || pack.name || fn,
        version: pack.version || '1.0.0',
        description: pack.description || '',
        opsCount: ops.length,
        valid: val.ok,
        pack,
      });
    } catch (err) {
      list.push({ file: fn, relPath: `assets/custom/mods/${fn}`, valid: false, error: err.message });
    }
  }
  return list;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Request body exceeds 2 MB limit'));
        req.destroy();
      }
    });
    req.on('end', () => resolve(raw));
    req.on('error', reject);
  });
}

// Watch assets/custom/mods/ so edits written directly by Cindy or external editors hot-reload instantly!
const watchTimers = new Map();
try {
  fs.watch(CUSTOM_MODS_DIR, (_ev, filename) => {
    if (!filename || !filename.endsWith('.json')) return;
    clearTimeout(watchTimers.get(filename));
    watchTimers.set(filename, setTimeout(() => {
      const fp = path.join(CUSTOM_MODS_DIR, filename);
      if (!fs.existsSync(fp)) return;
      try {
        const pack = JSON.parse(fs.readFileSync(fp, 'utf8'));
        const ops = ModAPI.packToOps(pack);
        const val = ModAPI.validateOps(ops);
        if (val.ok) {
          broadcastSse('mod-updated', {
            source: 'fs-watch',
            file: filename,
            modId: pack.modId || pack.id || filename,
            pack,
          });
          console.log(`[Bridge] Auto-pushed changed mod: ${filename} (${ops.length} ops) -> ${sseClients.size} clients`);
        }
      } catch (_) {}
    }, 180));
  });
} catch (err) {
  console.warn('[Bridge] fs.watch unavailable:', err.message);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(urlObj.pathname);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    res.end();
    return;
  }

  // ---- REST & SSE Bridge API ----
  if (pathname === '/api/bridge-ping') {
    return sendJson(res, 200, { ok: true, service: 'wf-mod-bridge', protocol: ModAPI.PROTOCOL_VERSION, clients: sseClients.size });
  }
  if (pathname === '/api/capabilities') {
    return sendJson(res, 200, { ok: true, capabilities: ModAPI.getCapabilities() });
  }
  if (pathname === '/api/mods' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, dir: 'assets/custom/mods/', mods: listCustomMods() });
  }
  if (pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clients: sseClients.size + 1 })}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }
  if (pathname === '/api/mods/validate' && req.method === 'POST') {
    try {
      const pack = JSON.parse(await readBody(req) || '{}');
      const ops = ModAPI.packToOps(pack);
      const val = ModAPI.validateOps(ops);
      const evaluation = ModAPI.evaluateMod(pack);
      return sendJson(res, 200, { ok: val.ok, opsCount: ops.length, ...val, evaluation });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }
  if (pathname === '/api/mods/save' && req.method === 'POST') {
    try {
      const pack = JSON.parse(await readBody(req) || '{}');
      const ops = ModAPI.packToOps(pack);
      const val = ModAPI.validateOps(ops);
      if (!val.ok) {
        return sendJson(res, 422, { ok: false, errors: val.errors, warnings: val.warnings });
      }
      const rawId = String(pack.modId || pack.id || `mod_${Date.now().toString(36)}`);
      const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'custom_mod';
      pack.modId = safeId;
      const fn = `${safeId}.wfmod.json`;
      const fp = path.join(CUSTOM_MODS_DIR, fn);
      fs.writeFileSync(fp, JSON.stringify(pack, null, 2), 'utf8');
      broadcastSse('mod-updated', { source: 'api-save', file: fn, modId: safeId, pack });
      return sendJson(res, 200, {
        ok: true,
        modId: safeId,
        file: `assets/custom/mods/${fn}`,
        opsCount: ops.length,
        clientsNotified: sseClients.size,
        budgetReport: val.budgetReport,
      });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  // ---- Static File Serving (Game + Mod Studio + Design Plan) ----
  let rel = pathname === '/' ? '/index.html' : pathname;
  if (rel === '/mod-studio' || rel === '/mod-studio/') rel = '/mod-studio/index.html';
  if (rel === '/design-plan' || rel === '/design-plan/') rel = '/design-plan/index.html';
  const safePath = path.normalize(path.join(ROOT_DIR, rel));
  if (!safePath.startsWith(ROOT_DIR) || !fs.existsSync(safePath) || !fs.statSync(safePath).isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }
  res.writeHead(200, {
    'Content-Type': MIME[path.extname(safePath).toLowerCase()] || 'application/octet-stream',
    'Cache-Control': 'no-store',
  });
  fs.createReadStream(safePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`WF_MOD_BRIDGE_READY http://127.0.0.1:${PORT}/`);
  console.log(`  Game:       http://127.0.0.1:${PORT}/index.html`);
  console.log(`  Mod Studio: http://127.0.0.1:${PORT}/mod-studio/index.html`);
  console.log(`  DesignPlan: http://127.0.0.1:${PORT}/design-plan/index.html`);
});
