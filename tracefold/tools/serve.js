const http = require('node:http');
const fs = require('node:fs');
const file = __dirname + '/../dist/Tracefold.html';
const port = Number(process.env.PORT || 3000);
require('./build');
http
  .createServer((req, res) => {
    if (req.url !== '/' && req.url !== '/index.html') return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(port, process.env.HOST || '127.0.0.1', () => console.log('Tracefold listening on port', port));
