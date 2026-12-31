// Tiny static server for local play: npm start, then open the printed address.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const port = Number(process.env.PORT) || 8080;

http.createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = normalize(join(root, path.endsWith('/') ? path + 'index.html' : path));
    // Serve only the game's own web files.
    if (!file.startsWith(root) || !types[extname(file)] || file.includes(sep + '.')) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] + '; charset=utf-8' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, () => console.log(`http://localhost:${port}`));
