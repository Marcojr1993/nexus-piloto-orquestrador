// Testes do emissor (etapa 2) contra os emuladores locais de
// Database e Auth. Rodar: npm test  (sobe emuladores, roda, derruba)
//
// Pergunta do Marco aplicada aqui: se o emissor publicasse evento
// invalido, repetisse seq, ou fingisse trabalho depois de morto,
// algum teste falharia? Sim: cada teste confere o conteudo no banco
// e no arquivo, nao so que a chamada retornou.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Emissor, TransporteFirebase } = require('../scripts/emissor.js');

const BASE = 'http://127.0.0.1:9000';
const NS = 'demo-piloto-nexus-default-rtdb';

// Usuario dedicado do emulador com a claim do emissor, criado na
// hora. No banco real quem assina e a conta de servico; o caminho de
// usuario dedicado com claim e a alternativa documentada no README.
const EMAIL_EMISSOR = 'esteira@emulador.local';
const SENHA_EMISSOR = 'senha-so-do-emulador';
async function criarEmissorNoEmulador() {
  const cadastro = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=emulador',
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: EMAIL_EMISSOR, password: SENHA_EMISSOR,
        returnSecureToken: true }) });
  const usuario = await cadastro.json();
  assert.ok(usuario.localId, 'emulador criou o usuario emissor');
  const claim = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/demo-piloto-nexus/accounts:update',
    { method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
      body: JSON.stringify({ localId: usuario.localId,
        customAttributes: JSON.stringify({ emissor: true }) }) });
  assert.equal(claim.status, 200, 'claim emissor aplicada no emulador');
}

async function ler(caminho) {
  const r = await fetch(`${BASE}/${caminho}.json?ns=${NS}`);
  return { status: r.status, corpo: await r.json().catch(() => null) };
}

let diretorio;
let transporte;
let emissor;

before(async () => {
  const regras = fs.readFileSync(
    new URL('./database.rules.json', import.meta.url), 'utf8');
  const r = await fetch(`${BASE}/.settings/rules.json?ns=${NS}&access_token=owner`,
    { method: 'PUT', body: regras });
  assert.equal(r.status, 200, 'emulador aceitou as regras');
  await criarEmissorNoEmulador();
  diretorio = fs.mkdtempSync(path.join(os.tmpdir(), 'emissor-teste-'));
  transporte = await new TransporteFirebase({
    emulador: '127.0.0.1:9000',
    authEmulador: 'http://127.0.0.1:9099',
    databaseURL: 'https://demo-piloto-nexus-default-rtdb.firebaseio.com',
    projectId: 'demo-piloto-nexus',
    emailSenha: { email: EMAIL_EMISSOR, senha: SENHA_EMISSOR },
  }).conectar();
  emissor = new Emissor({ transporte, diretorioEventos: diretorio,
    tituloRodada: 'Rodada de teste do emissor', heartbeatMs: 300 });
});

after(async () => {
  await emissor.fechar();
  fs.rmSync(diretorio, { recursive: true, force: true });
});

const valido = {
  rodadaId: '900', tipo: 'etapa.iniciada', agente: 'executor',
  etapa: 'Execução', estado: 'trabalhando',
  fazendo: 'Rodando a suíte de prova do emissor.',
  pensando: 'Se o banco divergir do arquivo, o teste tem que falhar.',
  emissor: 'nexus',
};

test('evento valido publica estado e trilha, arquivo e banco contam a mesma historia', async () => {
  const { evento, publicado, verificado } = await emissor.emitir(valido);
  assert.equal(publicado, true);
  assert.equal(verificado, true, 'publicado so depois de reler estado e trilha');
  assert.equal(evento.seq, 1);
  const estado = await ler('piloto/estado/agentes/executor');
  assert.equal(estado.corpo.estado, 'trabalhando');
  assert.equal(estado.corpo.fazendo, valido.fazendo);
  const trilha = await ler('piloto/eventos/900/ev-0001');
  assert.equal(trilha.corpo.fazendo, valido.fazendo);
  assert.equal(trilha.corpo.seq, 1);
  const arquivo = JSON.parse(fs.readFileSync(
    path.join(diretorio, 'rodada-900.json'), 'utf8'));
  assert.equal(arquivo.eventos.length, 1);
  assert.equal(arquivo.eventos[0].fazendo, trilha.corpo.fazendo);
  assert.equal(arquivo.eventos[0].ocorridoEm, trilha.corpo.ocorridoEm);
  const rodada = await ler('piloto/estado/rodada');
  assert.equal(rodada.corpo.ultimoSeq, 1);
  assert.equal(rodada.corpo.situacao, 'em-andamento');
});

test('seq cresce sem repetir nem voltar', async () => {
  const segundo = await emissor.emitir({ ...valido, tipo: 'agente.entregou',
    estado: 'entregando', entregaPara: 'fiscal',
    fazendo: 'Entregando a evidência ao fiscal.' });
  assert.equal(segundo.evento.seq, 2);
  const terceiro = await emissor.emitir({ ...valido, agente: 'fiscal',
    tipo: 'etapa.concluida', estado: 'sucesso',
    fazendo: 'Evidência conferida.', resultado: { cenarios: '9 de 9', ci: 'verde' } });
  assert.equal(terceiro.evento.seq, 3);
  const trilha = await ler('piloto/eventos/900');
  assert.deepEqual(Object.keys(trilha.corpo).sort(),
    ['ev-0001', 'ev-0002', 'ev-0003']);
  const arquivo = JSON.parse(fs.readFileSync(
    path.join(diretorio, 'rodada-900.json'), 'utf8'));
  assert.deepEqual(arquivo.eventos.map((e) => e.seq), [1, 2, 3]);
});

test('evento invalido e rejeitado antes de gravar ou publicar', async () => {
  const casos = [
    { agente: 'desconhecido' },
    { tipo: 'tipo.inventado' },
    { estado: 'voando' },
    { fazendo: 'x'.repeat(281) },
    { link: 'http://interno.exemplo/segredo' },
    { token: 'campo proibido' },
    { fazendo: 'senha: hunter2' },
    { pensando: 'Bearer abcdefghijklmnopqrstuvwxyz' },
    { resultado: { cenarios: '9 de 9', chute: 1 } },
    { emissor: 'anonimo' },
  ];
  const antes = JSON.parse(fs.readFileSync(
    path.join(diretorio, 'rodada-900.json'), 'utf8')).eventos.length;
  for (const caso of casos) {
    await assert.rejects(
      () => emissor.emitir({ ...valido, ...caso }),
      /Evento rejeitado/, JSON.stringify(caso).slice(0, 50));
  }
  const depois = JSON.parse(fs.readFileSync(
    path.join(diretorio, 'rodada-900.json'), 'utf8')).eventos.length;
  assert.equal(depois, antes, 'arquivo nao ganhou evento invalido');
  const trilha = await ler('piloto/eventos/900');
  assert.equal(Object.keys(trilha.corpo).length, 3,
    'banco nao ganhou evento invalido');
});

test('heartbeat renova o sinal do agente sem virar evento na trilha', async () => {
  const antes = (await ler('piloto/estado/agentes/fiscal/atualizadoEm')).corpo;
  emissor.iniciarHeartbeat();
  await new Promise((r) => setTimeout(r, 800));
  emissor.pararHeartbeat();
  const depois = (await ler('piloto/estado/agentes/fiscal/atualizadoEm')).corpo;
  assert.notEqual(depois, antes, 'heartbeat renovou atualizadoEm');
  const trilha = await ler('piloto/eventos/900');
  assert.equal(Object.keys(trilha.corpo).length, 3,
    'heartbeat nao inundou a trilha');
});

test('matar o emissor no meio marca desconectado no banco', async () => {
  // Processo filho de verdade, morto com SIGKILL: sem fechamento
  // limpo, sem chance de avisar. Quem marca e o onDisconnect.
  const filho = spawn(process.execPath, ['-e', `
    const { Emissor, TransporteFirebase } = require(${JSON.stringify(
      path.join(process.cwd(), '..', 'scripts', 'emissor.js'))});
    (async () => {
      const transporte = await new TransporteFirebase({
        emulador: '127.0.0.1:9000',
        authEmulador: 'http://127.0.0.1:9099',
        databaseURL: 'https://demo-piloto-nexus-default-rtdb.firebaseio.com',
        projectId: 'demo-piloto-nexus',
        emailSenha: { email: ${JSON.stringify(EMAIL_EMISSOR)},
          senha: ${JSON.stringify(SENHA_EMISSOR)} },
      }).conectar();
      const emissor = new Emissor({ transporte,
        diretorioEventos: ${JSON.stringify(diretorio)} });
      await emissor.emitir({ rodadaId: '900', tipo: 'etapa.iniciada',
        agente: 'construtor', etapa: 'Construção', estado: 'trabalhando',
        fazendo: 'Trabalhando quando o processo morrer.', emissor: 'nexus' });
      console.log('PRONTO');
      setInterval(() => {}, 1000);
    })().catch((e) => { console.error(e); process.exit(1); });
  `], { stdio: ['ignore', 'pipe', 'pipe'] });
  let saida = '';
  filho.stdout.on('data', (d) => { saida += d; });
  filho.stderr.on('data', (d) => { saida += d; });
  const limite = Date.now() + 20000;
  while (!saida.includes('PRONTO') && Date.now() < limite) {
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok(saida.includes('PRONTO'), 'filho emitiu e ficou vivo: ' + saida);
  const vivo = await ler('piloto/estado/agentes/construtor/estado');
  assert.equal(vivo.corpo, 'trabalhando');
  filho.kill('SIGKILL');
  let estado = null;
  const limite2 = Date.now() + 20000;
  while (Date.now() < limite2) {
    estado = (await ler('piloto/estado/agentes/construtor/estado')).corpo;
    if (estado === 'desconectado') break;
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.equal(estado, 'desconectado',
    'onDisconnect marcou o agente morto, nao fingiu trabalho');
});
