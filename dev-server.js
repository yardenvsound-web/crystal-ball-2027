// Local development only. Serves the page and the API function on one port.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import fortune from './api/fortune.js';

const PORT = 3000;

// Closed list, so private files such as .env are never served.
const FILES = {
  '/': ['index.html', 'text/html'],
  '/index.html': ['index.html', 'text/html'],
  '/styles.css': ['styles.css', 'text/css'],
  '/app.js': ['app.js', 'text/javascript'],
};

const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  try {
    if (path === '/api/fortune') return await fortune(req, res);

    if (!Object.hasOwn(FILES, path)) {
      res.statusCode = 404;
      return res.end('Not found');
    }
    const [name, type] = FILES[path];
    const content = await readFile(new URL(name, import.meta.url));
    res.setHeader('Content-Type', `${type}; charset=utf-8`);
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
