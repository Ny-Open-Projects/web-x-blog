const http = require('http');
http.createServer((req, res) => {
  res.writeHead(200, {'Content-Type': 'text/plain; charset=utf-8'});
  res.end('hello from server 172.30.0.10');
}).listen(8080, () => console.log('listening 8080'));
