import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3456;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
};

function parseMonthSortKey(filename) {
  const m = /^T(\d+)[_-]/i.exec(filename);
  return m ? Number(m[1]) : 999;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/photos') {
    const photosDir = path.join(__dirname, 'assets', 'photos');
    const items = [];
    const byFilename = {};
    try {
      const files = fs
        .readdirSync(photosDir)
        .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f))
        .sort((a, b) => {
          const ma = parseMonthSortKey(a);
          const mb = parseMonthSortKey(b);
          if (ma !== mb) return ma - mb;
          return a.localeCompare(b, 'en', { numeric: true });
        });

      files.forEach((file, idx) => {
        const url = `assets/photos/${encodeURIComponent(file)}`;
        items.push({
          index: idx + 1,
          filename: file,
          month: parseMonthSortKey(file),
          url
        });
        byFilename[file] = url;
      });
    } catch {
      // Directory missing or unreadable; return empty list
    }

    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache'
    });
    res.end(JSON.stringify({ items, byFilename }));
    return;
  }

  let safePath = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  if (safePath === '/' || safePath === '\\') {
    safePath = 'index.html';
  }
  const filePath = path.join(__dirname, safePath);

  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Pixel Ludo Anniversary running on port ${PORT}`);
});
