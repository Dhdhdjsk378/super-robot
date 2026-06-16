const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);

loadEnvFile(path.join(ROOT, '.env'));

const VIDEO_API_KEY = process.env.VIDEO_API_KEY || '';
const MAX_BODY_BYTES = 20_000;

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === '/api/config' && req.method === 'GET') {
      return sendJson(res, 200, {
        ok: true,
        apiRequired: Boolean(VIDEO_API_KEY),
        maxDurationSeconds: 300,
        supportedAspectRatios: ['9:16', '16:9']
      });
    }

    if (url.pathname === '/api/create-job' && req.method === 'POST') {
      if (VIDEO_API_KEY && !isAuthorized(req)) {
        return sendJson(res, 401, { ok: false, error: 'Invalid or missing API key.' });
      }

      const body = await readJson(req);
      const prompt = String(body.prompt || '').trim();
      const duration = Number(body.duration || 0);
      const aspect = String(body.aspect || '');
      const style = String(body.style || 'auto');
      const fps = Number(body.fps || 30);

      if (prompt.length < 3) {
        return sendJson(res, 400, { ok: false, error: 'Prompt must be at least 3 characters.' });
      }
      if (prompt.length > 1200) {
        return sendJson(res, 400, { ok: false, error: 'Prompt is too long. Maximum is 1200 characters.' });
      }
      if (!Number.isFinite(duration) || duration < 5 || duration > 300) {
        return sendJson(res, 400, { ok: false, error: 'Duration must be between 5 and 300 seconds.' });
      }
      if (!['9:16', '16:9'].includes(aspect)) {
        return sendJson(res, 400, { ok: false, error: 'Aspect ratio must be 9:16 or 16:9.' });
      }
      if (![24, 30].includes(fps)) {
        return sendJson(res, 400, { ok: false, error: 'FPS must be 24 or 30.' });
      }

      const jobId = crypto.randomUUID();
      return sendJson(res, 200, {
        ok: true,
        jobId,
        message: 'Video job authorized. Browser render may begin.',
        settings: { prompt, duration, aspect, style, fps }
      });
    }

    if (url.pathname.startsWith('/api/')) {
      return sendJson(res, 404, { ok: false, error: 'API route not found.' });
    }

    return serveStatic(url.pathname, res);
  } catch (error) {
    return sendJson(res, 500, { ok: false, error: 'Server error.' });
  }
});

server.listen(PORT, () => {
  console.log(`Prompt Video Studio running at http://localhost:${PORT}`);
  console.log(VIDEO_API_KEY ? 'API key protection: ON' : 'API key protection: OFF');
});

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    value = value.replace(/^['"]|['"]$/g, '');
    if (key && process.env[key] === undefined) process.env[key] = value;
  }
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data, null, 2));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (Buffer.byteLength(body) > MAX_BODY_BYTES) {
        req.destroy();
        reject(new Error('Request body too large.'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on('error', reject);
  });
}

function isAuthorized(req) {
  const auth = req.headers.authorization || '';
  const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
  const xApiKey = String(req.headers['x-api-key'] || '').trim();
  const provided = bearer || xApiKey;
  return safeEqual(provided, VIDEO_API_KEY);
}

function safeEqual(a, b) {
  const aBuffer = Buffer.from(String(a));
  const bBuffer = Buffer.from(String(b));
  if (aBuffer.length !== bBuffer.length) return false;
  return crypto.timingSafeEqual(aBuffer, bBuffer);
}

function serveStatic(pathname, res) {
  const cleanPath = pathname === '/' ? '/index.html' : decodeURIComponent(pathname);
  const requestedPath = path.normalize(path.join(ROOT, cleanPath));

  if (!requestedPath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Forbidden');
  }

  fs.stat(requestedPath, (error, stat) => {
    if (error || !stat.isFile()) {
      const fallback = path.join(ROOT, 'index.html');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return fs.createReadStream(fallback).pipe(res);
    }

    const ext = path.extname(requestedPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': contentTypes[ext] || 'application/octet-stream',
      'Cache-Control': ext === '.html' ? 'no-store' : 'public, max-age=3600'
    });
    fs.createReadStream(requestedPath).pipe(res);
  });
}
