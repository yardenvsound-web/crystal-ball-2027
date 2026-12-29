// Local development only. Serves the page and the API function on one port.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import fortune from './api/fortune.js';

const PORT = 3000;
const MAX_BODY_BYTES = 2_000_000;

// Closed list, so private files such as .env are never served.
const FILES = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/guide.html': ['guide.html', 'text/html'],
  '/d.html': ['d.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
  '/sound.js': ['sound.js', 'text/javascript'],
  '/sign.js': ['sign.js', 'text/javascript'],
  '/jobs.json': ['jobs.json', 'application/json'],
  '/assets/fortune-teller.jpg': ['assets/fortune-teller.jpg', 'image/jpeg'],
  '/assets/event-host.jpg': ['assets/event-host.jpg', 'image/jpeg'],
  '/assets/event-icon.png': ['assets/event-icon.png', 'image/png'],
  '/assets/event-logo.svg': ['assets/event-logo.svg', 'image/svg+xml'],
  '/assets/icon.svg': ['assets/icon.svg', 'image/svg+xml'],
  '/assets/icon.png': ['assets/icon.png', 'image/png'],
  '/assets/logo.svg': ['assets/logo.svg', 'image/svg+xml'],
};

function sendError(res, status, error) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify({ ok: false, error }));
}

// Vercel parses the JSON body before calling the function. This does the same.
async function runFortune(req, res) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) return sendError(res, 413, 'too_large');

  if (size > 0) {
    try {
      req.body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch {
      return sendError(res, 400, 'bad_request');
    }
  }
  return fortune(req, res);
}

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  try {
    if (path === '/api/fortune') return await runFortune(req, res);

    if (!Object.hasOwn(FILES, path)) {
      res.statusCode = 404;
      return res.end('Not found');
    }
    const [name, type] = FILES[path];
    const content = await readFile(new URL(name, import.meta.url));
    res.setHeader('Content-Type', type.startsWith('image/') ? type : `${type}; charset=utf-8`);
    res.setHeader('Cache-Control', 'no-store');
    res.end(content);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.end('Server error');
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Open http://localhost:${PORT}`);
});
