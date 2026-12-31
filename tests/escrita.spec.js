// Testes do ponto unico de escrita, releitura e marca de origem.
// Pergunta do Marco: se a escrita furasse o ponto unico, se a
// releitura nao pegasse divergencia, ou se a metrica de origem
// inventasse autoria, algum teste falharia? Sim, cada um confere
// conteudo e efeito, nao so que a chamada retornou.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { escrever, adaptadorArquivo, adaptadorTexto } =
  require('../scripts/escrita');
const { Emissor } = require('../scripts/emissor');
const { medirOrigem } = require('../scripts/medir-origem');

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'escrita-teste-'));
}

test('escrita fora do contrato e rejeitada antes de escrever', async () => {
  let chamou = 0;
  const adaptador = {
    escrever: async () => { chamou++; },
    reler: async () => ({}),
  };
  const casos = [
    // sem marca de origem
    { tipo: 'evento', destino: 'arquivo', conteudo: { a: 1 } },
    // autor desconhecido
    { tipo: 'evento', destino: 'arquivo',
      origem: { autor: 'anonimo', natureza: 'ia' }, conteudo: { a: 1 } },
    // humano fingindo ser agente e vice-versa
    { tipo: 'evento', destino: 'arquivo',
      origem: { autor: 'marco', natureza: 'ia' }, conteudo: { a: 1 } },
    { tipo: 'evento', destino: 'arquivo',
      origem: { autor: 'construtor', natureza: 'humano' }, conteudo: { a: 1 } },
    // campo fora do esquema do artefato
    { tipo: 'evento', destino: 'arquivo', chute: true,
      origem: { autor: 'nexus', natureza: 'ia' }, conteudo: { a: 1 } },
    // tipo fora da lista fechada
    { tipo: 'planilha', destino: 'arquivo',
      origem: { autor: 'nexus', natureza: 'ia' }, conteudo: { a: 1 } },
    // destino futuro documentado, ainda sem integracao: rejeita,
    // nao finge que escreveu no Jira
    { tipo: 'status', destino: 'jira',
      origem: { autor: 'nexus', natureza: 'ia' },
      conteudo: { card: 'QA-1', status: 'pronto' } },
    { tipo: 'status', destino: 'gerenciador-testes',
      origem: { autor: 'nexus', natureza: 'ia' }, conteudo: { caso: 1 } },
  ];
  for (const caso of casos) {
    await expect(escrever({ ...caso, adaptador }))
      .rejects.toThrow(/Escrita rejeitada|nao implementado|não implementado/);
  }
  expect(chamou).toBe(0);
});

test('escrita valida carimba origem, escreve e rele conferindo', async () => {
  const dir = tmp();
  const arquivo = path.join(dir, 'rodada-900.json');
  const r = await escrever({
    tipo: 'evento', destino: 'arquivo',
    origem: { autor: 'executor', natureza: 'ia' },
    conteudo: { rodada: '900', eventos: [{ seq: 1 }] },
    adaptador: adaptadorArquivo(arquivo),
  });
  expect(r.verificado).toBe(true);
  const gravado = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  expect(gravado.origem.autor).toBe('executor');
  expect(gravado.origem.natureza).toBe('ia');
  expect(gravado.eventos[0].seq).toBe(1);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('releitura pega divergencia forcada e nao declara sucesso', async () => {
  const dir = tmp();
  const arquivo = path.join(dir, 'x.json');
  const base = adaptadorArquivo(arquivo);
  const corrupto = {
    escrever: async (conteudo) => {
      await base.escrever(conteudo);
      const gravado = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
      gravado.eventos[0].seq = 999;
      fs.writeFileSync(arquivo, JSON.stringify(gravado));
    },
    reler: base.reler,
  };
  await expect(escrever({
    tipo: 'evento', destino: 'arquivo',
    origem: { autor: 'nexus', natureza: 'ia' },
    conteudo: { rodada: '900', eventos: [{ seq: 1 }] },
    adaptador: corrupto,
  })).rejects.toThrow(/diverg/i);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('bdd e relatorio em texto levam marca de origem no cabecalho', async () => {
  const dir = tmp();
  const arquivo = path.join(dir, 'tarefa.md');
  await escrever({
    tipo: 'bdd', destino: 'arquivo',
    origem: { autor: 'leitor', natureza: 'ia' },
    conteudo: { texto: '# Tarefa\n\nCenario: login\n' },
    adaptador: adaptadorTexto(arquivo),
  });
  const gravado = fs.readFileSync(arquivo, 'utf8');
  expect(gravado).toContain('origem: leitor (ia)');
  expect(gravado).toContain('Cenario: login');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('emissor carimba origem no registro e so publica apos reler', async () => {
  const dir = tmp();
  const banco = {};
  const transporteFiel = {
    publicar: async (caminhos) => { Object.assign(banco, caminhos); },
    ler: async (caminho) => banco[caminho] ?? null,
  };
  const emissor = new Emissor({ transporte: transporteFiel,
    diretorioEventos: dir, tituloRodada: 'Teste origem' });
  const r = await emissor.emitir({
    rodadaId: '901', tipo: 'etapa.iniciada', agente: 'executor',
    etapa: 'Execução', estado: 'trabalhando',
    fazendo: 'Rodando a prova de origem.', emissor: 'nexus',
  });
  expect(r.publicado).toBe(true);
  expect(r.verificado).toBe(true);
  expect(r.registro.origem.autor).toBe('executor');
  expect(r.registro.origem.natureza).toBe('ia');
  expect(r.registro.origem.registradoPor).toBe('nexus');
  const arquivo = JSON.parse(
    fs.readFileSync(path.join(dir, 'rodada-901.json'), 'utf8'));
  expect(arquivo.eventos[0].origem.natureza).toBe('ia');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('divergencia entre arquivo e banco vira erro, nunca sucesso', async () => {
  const dir = tmp();
  const banco = {};
  const transporteMentiroso = {
    publicar: async (caminhos) => {
      Object.assign(banco, caminhos);
      const chave = Object.keys(banco).find((k) => k.includes('/eventos/'));
      banco[chave] = { ...banco[chave], seq: 777, fazendo: 'outra historia' };
    },
    ler: async (caminho) => banco[caminho] ?? null,
  };
  const emissor = new Emissor({ transporte: transporteMentiroso,
    diretorioEventos: dir, tituloRodada: 'Teste divergencia' });
  const r = await emissor.emitir({
    rodadaId: '902', tipo: 'etapa.iniciada', agente: 'executor',
    etapa: 'Execução', estado: 'trabalhando',
    fazendo: 'Historia verdadeira do arquivo.', emissor: 'nexus',
  });
  expect(r.publicado).toBe(false);
  expect(r.verificado).toBe(false);
  expect(String(r.erroPublicacao && r.erroPublicacao.message))
    .toMatch(/diverg/i);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('nenhum script escreve fora do ponto unico', () => {
  const dir = path.join(__dirname, '..', 'scripts');
  for (const nome of fs.readdirSync(dir)) {
    if (!nome.endsWith('.js') || nome === 'escrita.js') continue;
    const fonte = fs.readFileSync(path.join(dir, nome), 'utf8');
    expect(fonte, nome + ' nao grava arquivo direto')
      .not.toContain('writeFileSync');
    // transporte.publicar so pode ser chamado pelo adaptador em
    // escrita.js; a definicao do metodo no TransporteFirebase e
    // "async publicar", nao chamada.
    expect(fonte, nome + ' nao publica direto')
      .not.toContain('.publicar(');
  }
});

test('metrica de origem das rodadas 001 e 002 nasce do registro', () => {
  const ler = (n) => JSON.parse(fs.readFileSync(
    path.join(__dirname, '..', 'eventos', 'rodada-' + n + '.json'), 'utf8'));
  const m1 = medirOrigem(ler('001'));
  expect(m1.eventos.total).toBe(13);
  expect(m1.eventos.ia).toBe(11);
  expect(m1.eventos.humano).toBe(2);
  expect(m1.eventos.naoRegistrado).toBe(0);
  const m2 = medirOrigem(ler('002'));
  expect(m2.eventos.total).toBe(12);
  expect(m2.eventos.ia).toBe(10);
  expect(m2.eventos.humano).toBe(2);
  // Artefato sem autoria registrada nao vira numero inventado.
  for (const m of [m1, m2]) {
    const relatorio = m.artefatos.find((a) => a.tipo === 'relatorio');
    expect(relatorio.origem).toBe('não registrado');
    expect(m.artefatosResumo.naoRegistrado).toBeGreaterThan(0);
  }
});

test('origem maquina so vale para executor deterministico', async () => {
  let chamou = 0;
  const adaptador = {
    escrever: async () => { chamou++; },
    reler: async () => ({}),
  };
  const disfarces = [
    { autor: 'construtor', natureza: 'maquina', registradoPor: 'maquina' },
    { autor: 'nexus', natureza: 'maquina', registradoPor: 'maquina' },
    { autor: 'marco', natureza: 'maquina', registradoPor: 'maquina' },
    { autor: 'executor', natureza: 'maquina', registradoPor: 'nexus' },
    { autor: 'executor', natureza: 'maquina' },
  ];
  for (const origem of disfarces) {
    await expect(escrever({ tipo: 'status', destino: 'arquivo',
      origem, conteudo: { etapa: 'Execução' }, adaptador }))
      .rejects.toThrow(/maquina/);
  }
  expect(chamou).toBe(0);

  const dir = tmp();
  const arquivo = path.join(dir, 'execucao.json');
  const r = await escrever({
    tipo: 'status', destino: 'arquivo',
    origem: { autor: 'executor', natureza: 'maquina',
      registradoPor: 'maquina' },
    conteudo: { etapa: 'Execução', resultado: 'verde' },
    adaptador: adaptadorArquivo(arquivo),
  });
  expect(r.verificado).toBe(true);
  expect(JSON.parse(fs.readFileSync(arquivo, 'utf8')).origem.natureza)
    .toBe('maquina');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('aprovacao com hash caduca se o BDD mudar', async () => {
  const { hashBdd, verificarAprovacao } = require('../scripts/aprovacao');
  const tarefa = path.join(__dirname, '..', 'tarefas',
    '003-ordenacao-catalogo-ensaio.md');
  const hashAprovado =
    'a6e163bad469031d0ab7a4dd2069b91090293d00f9cb10986ceb22e430788f80';
  expect(verificarAprovacao(tarefa, hashAprovado).aprovado).toBe(true);

  const dir = tmp();
  const copia = path.join(dir, 'tarefa-alterada.md');
  const texto = fs.readFileSync(tarefa, 'utf8')
    .replace('menor para o maior', 'menor para o menor');
  fs.writeFileSync(copia, texto);
  expect(hashBdd(texto)).not.toBe(hashAprovado);
  expect(() => verificarAprovacao(copia, hashAprovado))
    .toThrow(/caducou/);
  fs.rmSync(dir, { recursive: true, force: true });
});
