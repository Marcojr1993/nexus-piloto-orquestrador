// Testes da aba Ao vivo (etapa 3) contra o emulador local.
// Rodar: npm test  (sobe emuladores, roda, derruba)
//
// Pergunta do Marco aplicada aqui: se o painel abrisse no meio da
// rodada mostrando o começo, animasse evento repetido, congelasse
// fingindo conexão ou deixasse agente sem sinal trabalhando para
// sempre, algum teste falharia? Sim: cada teste confere o conteúdo
// na tela pelo gancho __painel e pelo texto visível, não só que a
// página carregou. Nenhum evento de teste toca o banco real.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('@playwright/test');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = 'http://127.0.0.1:9000';
const NS = 'demo-piloto-nexus-default-rtdb';
const DONO = 'access_token=owner'; // só emulador: semeia sem claim
const AGENTES = ['nexus', 'leitor', 'construtor', 'revisor', 'executor',
  'fiscal', 'diagnostico', 'marco'];

function iso(segundosAtras = 0) {
  return new Date(Date.now() - segundosAtras * 1000).toISOString();
}
function estadoBase(rodada, agentesExtra = {}) {
  const agentes = {};
  for (const id of AGENTES) {
    agentes[id] = { estado: 'aguardando', fazendo: 'Sem rodada ao vivo agora.',
      atualizadoEm: iso() };
  }
  Object.assign(agentes, agentesExtra);
  return { versao: 1, atualizadoEm: iso(), agentes, ...(rodada ? { rodada } : {}) };
}
function evento(seq, extra = {}) {
  return { versao: 1, rodadaId: '901', seq, tipo: 'etapa.iniciada',
    agente: 'construtor', etapa: 'Construção', estado: 'trabalhando',
    fazendo: 'Evento ' + seq + ' da prova do painel ao vivo.',
    pensando: 'Conferindo o conteúdo, não só o carregamento.',
    emissor: 'nexus', ocorridoEm: iso(), ...extra };
}
async function gravar(caminho, corpo, metodo = 'PUT') {
  const r = await fetch(`${BASE}/${caminho}.json?ns=${NS}&${DONO}`,
    { method: metodo, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo) });
  assert.equal(r.status, 200, 'emulador aceitou ' + caminho);
}
async function semearMeioDaRodada() {
  const eventos = {};
  for (const seq of [1, 2, 3]) {
    eventos['ev-' + String(seq).padStart(4, '0')] = evento(seq);
  }
  await gravar('piloto', {
    estado: estadoBase(
      { id: '901', titulo: 'Prova da aba ao vivo', situacao: 'em-andamento',
        iniciadaEm: iso(120), ultimoSeq: 3 },
      { construtor: { estado: 'trabalhando',
          fazendo: 'Evento 3 da prova do painel ao vivo.',
          pensando: 'Conferindo o conteúdo, não só o carregamento.',
          atualizadoEm: iso() } }),
    eventos: { '901': eventos }
  });
}

let servidor;
let proxy;
let socketsProxy = new Set();
function subirProxy() {
  return new Promise((resolve) => {
    proxy = net.createServer((cliente) => {
      const destino = net.connect(9000, '127.0.0.1');
      socketsProxy.add(cliente); socketsProxy.add(destino);
      cliente.pipe(destino); destino.pipe(cliente);
      cliente.on('error', () => destino.destroy());
      destino.on('error', () => cliente.destroy());
    });
    proxy.listen(9010, '127.0.0.1', resolve);
  });
}
async function derrubarProxy() {
  for (const socket of socketsProxy) socket.destroy();
  socketsProxy.clear();
  await new Promise((resolve) => proxy.close(resolve));
}
let navegador;
let contexto;
let pagina;

before(async () => {
  const regras = fs.readFileSync(new URL('./database.rules.json', import.meta.url), 'utf8');
  const r = await fetch(`${BASE}/.settings/rules.json?ns=${NS}&${DONO}`,
    { method: 'PUT', body: regras });
  assert.equal(r.status, 200, 'emulador aceitou as regras');
  await semearMeioDaRodada();
  await subirProxy();
  servidor = spawn(process.execPath, ['scripts/servir-painel.js'],
    { cwd: RAIZ, env: { ...process.env, PORTA_PAINEL: '4179' },
      stdio: ['ignore', 'pipe', 'pipe'] });
  await new Promise((resolve, reject) => {
    const limite = setTimeout(() => reject(new Error('servidor do painel não subiu')), 10000);
    servidor.stdout.on('data', (d) => {
      if (String(d).includes('no ar')) { clearTimeout(limite); resolve(); }
    });
  });
  navegador = await chromium.launch();
  contexto = await navegador.newContext({ viewport: { width: 1280, height: 900 } });
  pagina = await contexto.newPage();
  // GitHub fora da prova: o cartão dele não pode mascarar o ao vivo.
  await pagina.route('https://api.github.com/**', (rota) => rota.abort());
});
after(async () => {
  await navegador.close();
  servidor.kill();
  await derrubarProxy().catch(() => {});
});

const urlPainel = 'http://127.0.0.1:4179/painel/?firebaseDatabaseUrl=' +
  encodeURIComponent('http://127.0.0.1:9010') + '&firebaseNamespace=' + NS;
async function estadoPainel() {
  return pagina.evaluate(() => window.__painel.estado());
}
async function esperar(condicao, rotulo, limiteMs = 15000) {
  const limite = Date.now() + limiteMs;
  let ultimo;
  while (Date.now() < limite) {
    ultimo = await estadoPainel();
    if (condicao(ultimo)) return ultimo;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.fail(rotulo + ' — estado final: ' + JSON.stringify(ultimo).slice(0, 600));
}

test('abrir no meio da rodada mostra o estado certo, sem replay do começo', async () => {
  await pagina.goto(urlPainel);
  const e = await esperar((s) => s.conexao === 'conectado' && s.ultimoSeq === 3,
    'painel conectou e leu a fotografia no seq 3');
  assert.equal(e.modo, 'ao-vivo');
  assert.equal(e.seloAoVivo, true, 'selo AO VIVO só conectado');
  assert.equal(e.rodadaAoVivo, '901');
  assert.equal(e.agentes.construtor.status, 'trabalhando');
  assert.match(e.agentes.construtor.fazendo, /Evento 3/);
  assert.deepEqual(e.feedSeqs, ['3'],
    'feed nasce do último fato, não reproduz os eventos 1 e 2');
  assert.match(e.dialogo, /Evento 3/);
  const conexaoTexto = await pagina.locator('#conexao-estado').textContent();
  assert.match(conexaoTexto, /Conectado/);
  if (process.env.EVIDENCIA_PAINEL) {
    const dir = path.join(RAIZ, 'evidencias', 'painel-ao-vivo');
    fs.mkdirSync(dir, { recursive: true });
    await pagina.screenshot({ path: path.join(dir, '01-ao-vivo-desktop.png'), fullPage: true });
    const movel = await navegador.newContext({ viewport: { width: 390, height: 844 } });
    const paginaMovel = await movel.newPage();
    await paginaMovel.route('https://api.github.com/**', (rota) => rota.abort());
    await paginaMovel.goto(urlPainel);
    await paginaMovel.waitForFunction(
      () => window.__painel && window.__painel.estado().conexao === 'conectado');
    await paginaMovel.screenshot({ path: path.join(dir, '02-ao-vivo-mobile.png'), fullPage: true });
    await movel.close();
  }
});

test('evento novo anima uma vez; repetido é descartado por seq', async () => {
  const ev4 = evento(4, { agente: 'executor', etapa: 'Execução',
    fazendo: 'Evento 4 executando a prova ao vivo.' });
  await gravar('piloto', {
    'estado/agentes/executor': { estado: 'trabalhando', fazendo: ev4.fazendo,
      atualizadoEm: iso() },
    'estado/rodada/ultimoSeq': 4,
    'eventos/901/ev-0004': ev4
  }, 'PATCH');
  const e = await esperar((s) => s.ultimoSeq === 4 && s.feedSeqs.includes('4'),
    'evento 4 chegou e animou');
  assert.equal(e.agentes.executor.status, 'trabalhando');
  assert.match(e.dialogo, /Evento 4/);
  // Mesmo seq de novo, por outra chave: não pode animar segunda vez.
  await gravar('piloto/eventos/901/ev-0004-repetido', ev4);
  const depois = await esperar((s) => s.descartados >= 1,
    'repetido foi descartado');
  assert.equal(depois.feedSeqs.filter((s) => s === '4').length, 1,
    'feed tem o seq 4 uma única vez');
});

test('buraco de sequência avisa e relê o estado, sem animar por cima da falta', async () => {
  const ev6 = evento(6, { agente: 'fiscal', etapa: 'Fiscal', estado: 'sucesso',
    tipo: 'etapa.concluida', fazendo: 'Evento 6 depois do buraco.' });
  await gravar('piloto', {
    'estado/agentes/fiscal': { estado: 'sucesso', fazendo: ev6.fazendo,
      atualizadoEm: iso() },
    'estado/rodada/ultimoSeq': 6,
    'eventos/901/ev-0006': ev6
  }, 'PATCH');
  const e = await esperar((s) => s.lacunas >= 1 && s.ultimoSeq === 6,
    'lacuna detectada e estado relido');
  assert.match(e.avisoAoVivo, /Buraco de sequência/);
  assert.ok(!e.feedSeqs.includes('6'),
    'evento do buraco não foi animado como se nada faltasse');
  assert.equal(e.agentes.fiscal.status, 'sucesso',
    'fotografia relida mostra o fiscal concluído');
});

test('derrubar a conexão mostra reconectando, nunca congela fingindo', async () => {
  // Queda real: o proxy TCP entre painel e emulador morre com os
  // sockets abertos. Indicador tem que sair de conectado e o selo
  // sumir; quando o proxy volta, reconecta sozinho.
  await derrubarProxy();
  const caiu = await esperar(
    (s) => ['reconectando', 'desconectado'].includes(s.conexao) && !s.seloAoVivo,
    'indicador saiu de conectado e o selo sumiu');
  assert.notEqual(caiu.conexao, 'conectado');
  const texto = await pagina.locator('#conexao-estado').textContent();
  assert.match(texto, /Reconectando|Desconectado/);
  await subirProxy();
  await esperar((s) => s.conexao === 'conectado' && s.seloAoVivo,
    'reconexão automática restabeleceu o canal');
});

test('agente sem heartbeat há mais de 45s vira desconectado com horário', async () => {
  await gravar('piloto/estado', estadoBase(
    { id: '901', titulo: 'Prova da aba ao vivo', situacao: 'em-andamento',
      iniciadaEm: iso(300), ultimoSeq: 6 },
    { revisor: { estado: 'trabalhando',
        fazendo: 'Revisando quando o sinal morreu.',
        atualizadoEm: iso(90) } }));
  const e = await esperar((s) => s.agentes.revisor.status === 'desconectado',
    'revisor sem sinal virou desconectado');
  assert.match(e.agentes.revisor.fazendo, /Sem sinal desde \d{2}:\d{2}:\d{2}/);
  assert.match(e.agentes.revisor.fazendo, /Revisando quando o sinal morreu/,
    'último fato preservado, não apagado');
});

test('sem rodada, sala em repouso honesta e replay continua rotulado', async () => {
  await gravar('piloto/estado', estadoBase(null));
  const e = await esperar((s) => s.rodadaAoVivo === null,
    'estado sem rodada aplicado');
  assert.match(e.dialogo, /Sem rodada ao vivo agora/);
  assert.ok(Object.values(e.agentes).every((a) => a.status === 'aguardando'),
    'ninguém fingindo trabalho em repouso');
  await pagina.click('#aba-replay');
  const replay = await esperar((s) => s.modo === 'replay' && s.rodada !== null,
    'aba replay assumiu a cena');
  assert.equal(replay.seloAoVivo, false, 'selo some fora do ao vivo');
  const fonte = await pagina.locator('#fonte-dados').textContent();
  assert.match(fonte, /Replay:/);
});
