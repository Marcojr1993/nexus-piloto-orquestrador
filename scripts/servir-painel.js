// Servidor estático do painel, Node puro, sem dependência.
// Serve a raiz do projeto para o painel em /painel/ conseguir ler
// ../eventos/rodada-NNN.json, o mesmo caminho relativo do GitHub Pages.
// Uso: npm run painel, depois abrir http://localhost:4173/painel/
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTA = Number(process.env.PORTA_PAINEL) || 4173;
const RAIZ = path.resolve(__dirname, '..');

const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

const servidor = http.createServer((req, res) => {
  let caminhoUrl;
  try {
    caminhoUrl = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Endereço inválido.');
    return;
  }
  if (caminhoUrl === '/') caminhoUrl = '/painel/';
  if (caminhoUrl.endsWith('/')) caminhoUrl += 'index.html';

  // Proteção contra path traversal: o arquivo final precisa ficar
  // dentro da raiz do projeto.
  const arquivo = path.resolve(RAIZ, '.' + caminhoUrl);
  if (arquivo !== RAIZ && !arquivo.startsWith(RAIZ + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Fora da raiz do projeto.');
    return;
  }

  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Não encontrado: ' + caminhoUrl);
      return;
    }
    const tipo = TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': tipo, 'Cache-Control': 'no-store' });
    res.end(conteudo);
  });
});

servidor.listen(PORTA, () => {
  console.log('Painel da sala de controle no ar.');
  console.log('Abra http://localhost:' + PORTA + '/painel/');
  console.log('Servindo a raiz do projeto: ' + RAIZ);
  console.log('Para encerrar, Ctrl+C.');
});
