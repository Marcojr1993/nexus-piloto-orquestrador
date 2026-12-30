// Testes das regras do Realtime Database contra o emulador local, via REST.
// Rodar: npm test   (sobe o emulador, roda, derruba)
// Requer Java 25+ no PATH com o firebase-tools atual, o emulador do
// Realtime Database e um jar.
//
// Pergunta que estes testes respondem: se a regra estivesse quebrada
// e deixasse o publico escrever, algum teste falharia? Sim, os de
// escrita negada conferem o 401 e que o conteudo nao mudou. Se a
// leitura publica quebrasse, o positivo falharia no conteudo.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:9000';
const NS = 'demo-piloto-nexus-default-rtdb';

// Token de depuracao do emulador: JWT sem assinatura com as claims.
// So funciona no emulador local, nunca no banco real.
function token(uid, claims) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const corpo = {
    iss: 'https://securetoken.google.com/demo-piloto-nexus',
    aud: 'demo-piloto-nexus', auth_time: agora, sub: uid, user_id: uid,
    iat: agora, exp: agora + 3600, ...claims,
    firebase: { identities: {}, sign_in_provider: 'custom' },
  };
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64(corpo)}.`;
}
const EMISSOR = token('esteira', { emissor: true });
const INTRUSO = token('qualquer-um', {});

async function chamar(metodo, caminho, { auth, corpo } = {}) {
  const url = `${BASE}/${caminho}.json?ns=${NS}` + (auth ? `&auth=${auth}` : '');
  const r = await fetch(url, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return { status: r.status, corpo: await r.json().catch(() => null) };
}

const estadoValido = JSON.parse(
  fs.readFileSync(new URL('./estado-inicial.json', import.meta.url), 'utf8'),
).piloto.estado;

const eventoValido = {
  versao: 1, rodadaId: '003', seq: 1, tipo: 'rodada.iniciada',
  agente: 'nexus', etapa: 'Card', estado: 'trabalhando',
  fazendo: 'Abrindo a rodada 003.', emissor: 'nexus',
  ocorridoEm: '2026-12-30T17:05:00.000-03:00',
};

before(async () => {
  // Regras e estado inicial entram como no projeto real: regras pelo
  // arquivo, estado gravado pela identidade emissora.
  const regras = fs.readFileSync(
    new URL('./database.rules.json', import.meta.url), 'utf8');
  const r = await fetch(`${BASE}/.settings/rules.json?ns=${NS}&access_token=owner`,
    { method: 'PUT', body: regras });
  assert.equal(r.status, 200, 'emulador aceitou as regras');
  const s = await chamar('PUT', 'piloto/estado', { auth: EMISSOR, corpo: estadoValido });
  assert.equal(s.status, 200, 'emissor gravou o estado inicial');
});

test('leitura publica do estado passa e traz o conteudo', async () => {
  const r = await chamar('GET', 'piloto/estado');
  assert.equal(r.status, 200);
  assert.equal(r.corpo.versao, 1);
  assert.equal(r.corpo.agentes.nexus.estado, 'aguardando');
});

test('leitura fora do caminho do piloto e negada', async () => {
  assert.equal((await chamar('GET', 'segredos')).status, 401);
  assert.equal((await chamar('GET', '')).status, 401);
});

test('escrita publica no estado e negada e nao muda nada', async () => {
  // Escrita valida no formato: se a regra abrisse, ela passaria e o
  // conteudo mudaria. E isso que o teste prova que nao acontece.
  const adulterado = structuredClone(estadoValido);
  adulterado.agentes.nexus.fazendo = 'invadido pelo publico';
  const r = await chamar('PUT', 'piloto/estado', { corpo: adulterado });
  assert.equal(r.status, 401);
  const depois = await chamar('GET', 'piloto/estado/agentes/nexus/fazendo');
  assert.equal(depois.corpo, 'Sem rodada ao vivo agora.');
});

test('escrita publica de evento e negada', async () => {
  const r = await chamar('PUT', 'piloto/eventos/003/ev1', { corpo: eventoValido });
  assert.equal(r.status, 401);
});

test('autenticado sem claim de emissor nao escreve', async () => {
  const r = await chamar('PUT', 'piloto/eventos/003/ev2',
    { auth: INTRUSO, corpo: eventoValido });
  assert.equal(r.status, 401);
});

test('emissor grava evento valido e o publico le de volta', async () => {
  const r = await chamar('PUT', 'piloto/eventos/003/ev1',
    { auth: EMISSOR, corpo: eventoValido });
  assert.equal(r.status, 200);
  const lido = await chamar('GET', 'piloto/eventos/003/ev1');
  assert.equal(lido.status, 200);
  assert.equal(lido.corpo.fazendo, 'Abrindo a rodada 003.');
});

test('evento ja gravado nao pode ser alterado nem pelo emissor', async () => {
  const r = await chamar('PATCH', 'piloto/eventos/003/ev1',
    { auth: EMISSOR, corpo: { fazendo: 'reescrevendo a historia' } });
  assert.equal(r.status, 401);
  const lido = await chamar('GET', 'piloto/eventos/003/ev1');
  assert.equal(lido.corpo.fazendo, 'Abrindo a rodada 003.');
});

test('evento fora do esquema e negado mesmo para o emissor', async () => {
  const casos = [
    { agente: 'desconhecido' },
    { tipo: 'tipo.inventado' },
    { token: 'campo proibido' },
    { rodadaId: '999' },
    { link: 'http://interno.exemplo/segredo' },
    { fazendo: 'x'.repeat(281) },
  ];
  for (let i = 0; i < casos.length; i++) {
    const r = await chamar('PUT', `piloto/eventos/003/ev${10 + i}`,
      { auth: EMISSOR, corpo: { ...eventoValido, ...casos[i] } });
    assert.equal(r.status, 401, `caso ${JSON.stringify(casos[i]).slice(0, 40)}`);
  }
});
