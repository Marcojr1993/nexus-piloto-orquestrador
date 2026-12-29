// Ajuste de rede só para a máquina do Nexus, inerte em qualquer outra.
//
// Na máquina do Nexus, a saída passa por um proxy HTTP com autenticação
// e CA própria. O curl e o Node leem o proxy do ambiente, o Chromium
// não: ele recebe ERR_TUNNEL_CONNECTION_FAILED e, pelo túnel, um
// certificado assinado pela CA da máquina, que ele não conhece.
//
// Solução sem segredo em arquivo: um relé local em 127.0.0.1 que recebe
// o CONNECT do Chromium e repassa ao proxy injetando a autenticação
// lida do ambiente, mais a confiança na CA da máquina pelo hash da
// chave pública dela, calculado na hora do arquivo do sistema.
//
// Sem https_proxy no ambiente, opcoesDeRede devolve vazio e a suíte
// roda como em qualquer máquina.
const fs = require('fs');
const net = require('net');
const crypto = require('crypto');

const PORTA_RELE = 18080;
const CAMINHO_CA = '/usr/local/share/ca-certificates/hatch-egress-ca.crt';

function subirRele(proxy) {
  const cred = Buffer.from(
    `${decodeURIComponent(proxy.username)}:${decodeURIComponent(proxy.password)}`
  ).toString('base64');
  const server = net.createServer((client) => {
    let buf = Buffer.alloc(0);
    client.on('data', function onData(chunk) {
      buf = Buffer.concat([buf, chunk]);
      const fim = buf.indexOf('\r\n\r\n');
      if (fim === -1) return;
      client.removeListener('data', onData);
      const linha = buf.slice(0, fim).toString().split('\r\n')[0];
      const resto = buf.slice(fim + 4);
      const upstream = net.connect(Number(proxy.port), proxy.hostname, () => {
        upstream.write(
          `${linha}\r\nHost: ${linha.split(' ')[1]}\r\n` +
            `Proxy-Authorization: Basic ${cred}\r\n\r\n`
        );
      });
      let ubuf = Buffer.alloc(0);
      upstream.on('data', function onUp(c) {
        ubuf = Buffer.concat([ubuf, c]);
        const f = ubuf.indexOf('\r\n\r\n');
        if (f === -1) return;
        upstream.removeListener('data', onUp);
        const status = ubuf.slice(0, f).toString().split('\r\n')[0];
        if (!status.includes(' 200')) {
          client.end(ubuf);
          upstream.end();
          return;
        }
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (resto.length) upstream.write(resto);
        const sobra = ubuf.slice(f + 4);
        if (sobra.length) client.write(sobra);
        client.pipe(upstream);
        upstream.pipe(client);
      });
      upstream.on('error', () => client.destroy());
      client.on('error', () => upstream.destroy());
    });
  });
  server.on('error', () => {}); // relé já de pé de uma rodada anterior
  server.listen(PORTA_RELE, '127.0.0.1');
  server.unref();
}

function hashDaCa() {
  try {
    const pem = fs.readFileSync(CAMINHO_CA, 'utf8');
    const cert = new crypto.X509Certificate(pem);
    return crypto
      .createHash('sha256')
      .update(cert.publicKey.export({ type: 'spki', format: 'der' }))
      .digest('base64');
  } catch {
    return null;
  }
}

function opcoesDeRede() {
  const bruto = process.env.https_proxy || process.env.HTTPS_PROXY;
  if (!bruto) return {};
  let proxy;
  try {
    proxy = new URL(bruto);
  } catch {
    return {};
  }
  if (!proxy.username) return {};
  subirRele(proxy);
  const opcoes = { proxy: { server: `http://127.0.0.1:${PORTA_RELE}` } };
  const hash = hashDaCa();
  if (hash) {
    opcoes.launchOptions = {
      args: [`--ignore-certificate-errors-spki-list=${hash}`],
    };
  }
  return opcoes;
}

module.exports = { opcoesDeRede };
