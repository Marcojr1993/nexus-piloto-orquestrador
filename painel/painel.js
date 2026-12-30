// Sala de controle do Piloto Orquestrador Nexus.
// JavaScript puro, sem framework e sem dependência externa.
// A cena é desenhada em canvas, personagens e consoles em pixel art
// original feita em código. O replay lê ../eventos/rodada-NNN.json,
// caminho que funciona servindo a raiz do projeto localmente e no
// GitHub Pages a partir da raiz do repositório, com a página em
// /painel/. Se o fetch falhar, por exemplo abrindo o arquivo direto
// no navegador, entra a cópia embutida de reserva no fim deste
// arquivo, identificada na tela como cópia embutida.
'use strict';

/* ---------- Party: quem é quem, cor, classe e estação ---------- */
const DEFINICOES = [
  { id: 'leitor', nome: 'Leitor de card', classe: 'Mapeador', cor: '#4dd8ff', escura: '#1b6f8f', pele: '#f2c79b', cabelo: '#274156', acessorio: 'bone', tela: 'card', casa: [130, 292], console: [130, 208] },
  { id: 'construtor', nome: 'Construtor', classe: 'Playwright', cor: '#3ddc84', escura: '#177245', pele: '#c68863', cabelo: '#1d1d24', acessorio: 'capacete', tela: 'codigo', casa: [322, 276], console: [322, 192] },
  { id: 'revisor', nome: 'Revisor', classe: 'Checklist', cor: '#b388ff', escura: '#5e35b1', pele: '#ffe0bd', cabelo: '#6d4c41', acessorio: 'oculos', tela: 'checklist', casa: [638, 276], console: [638, 192] },
  { id: 'executor', nome: 'Executor', classe: 'Navegador', cor: '#ff9f43', escura: '#a85b12', pele: '#8d5524', cabelo: '#111111', acessorio: 'fone', tela: 'navegador', casa: [778, 292], console: [778, 208] },
  { id: 'fiscal', nome: 'Fiscal', classe: 'Eficácia', cor: '#ff6b81', escura: '#a4133c', pele: '#f2c79b', cabelo: '#3e2723', acessorio: 'lupa', tela: 'alvo', casa: [218, 466], console: [218, 392] },
  { id: 'nexus', nome: 'Nexus', classe: 'Orquestrador', cor: '#f2c14e', escura: '#9a7414', pele: '#ffe0bd', cabelo: '#20304d', acessorio: 'antena', tela: 'radar', casa: [480, 424], console: [480, 338] },
  { id: 'diagnostico', nome: 'Diagnóstico', classe: 'Defeitos', cor: '#7bed9f', escura: '#2f7d4f', pele: '#e8b08a', cabelo: '#455a64', acessorio: 'cruz', tela: 'batimento', casa: [692, 466], console: [692, 392] },
  { id: 'marco', nome: 'Marco', classe: 'Aprovação', cor: '#ffd700', escura: '#8a6d00', pele: '#c68863', cabelo: '#212121', acessorio: 'coroa', tela: 'portao', casa: [862, 466], console: [878, 378] }
];

const canvas = document.getElementById('cena');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const movimentoReduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const agentes = {};
for (const def of DEFINICOES) {
  agentes[def.id] = {
    ...def,
    x: def.casa[0], y: def.casa[1],
    alvoX: def.casa[0], alvoY: def.casa[1],
    modo: def.id === 'diagnostico' ? 'dormir' : 'idle',
    status: 'aguardando',
    direcao: 1, fase: Math.random() * Math.PI * 2,
    pacote: false, pulso: 0, ativo: false,
    velocidade: 0, fasePasso: Math.random() * Math.PI * 2,
    fazendo: 'Aguardando o início da rodada na própria estação.',
    pensando: 'Esperando a vez na esteira.',
    ultimaEntrega: 'Nenhuma entrega registrada nesta rodada ainda.'
  };
}

/* ---------- Estado do replay ---------- */
let rodadaAtual = null;      // objeto do JSON da rodada
let fonteAtual = 'arquivo';  // arquivo ou embutida
let indice = -1;             // último evento iniciado
let eventoAtual = null;      // { ev, progresso, duracao, fase }
let tocando = false;
let passoManual = false;
let velocidade = 1;
let terminou = false;
let modoAoVivo = false; // aba Ao vivo assume a cena; replay nao sobrescreve

const el = (id) => document.getElementById(id);
const DURACAO_BASE = 3600; // ms por evento na velocidade de apresentação

function rotuloStatus(status) {
  return {
    aguardando: 'aguardando', trabalhando: 'trabalhando', pensando: 'pensando',
    entregando: 'entregando', 'esperando-aprovacao': 'esperando aprovação',
    sucesso: 'sucesso', aprovado: 'aprovado', atencao: 'atenção',
    falha: 'falha', desconectado: 'desconectado'
  }[status] || status;
}

function montarParty() {
  const lista = el('party');
  lista.textContent = '';
  for (const def of DEFINICOES) {
    const li = document.createElement('li');
    li.id = 'party-' + def.id;
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.id = 'party-botao-' + def.id;
    botao.setAttribute('aria-label', 'Ver o que ' + def.nome + ' está fazendo e pensando');
    const cor = document.createElement('span');
    cor.className = 'cor'; cor.style.background = def.cor;
    const meio = document.createElement('span');
    const nome = document.createElement('span');
    nome.className = 'nome'; nome.textContent = def.nome;
    const classe = document.createElement('span');
    classe.className = 'classe'; classe.textContent = def.classe;
    meio.append(nome, classe);
    const status = document.createElement('span');
    status.className = 'status status-aguardando';
    status.id = 'status-' + def.id;
    status.textContent = 'aguardando';
    botao.append(cor, meio, status);
    li.appendChild(botao);
    lista.appendChild(li);
    botao.addEventListener('mouseenter', () => mostrarCartao(def.id, false));
    botao.addEventListener('focus', () => mostrarCartao(def.id, false));
    botao.addEventListener('mouseleave', () => esconderCartaoSeNaoFixado());
    botao.addEventListener('blur', () => esconderCartaoSeNaoFixado());
    botao.addEventListener('click', () => mostrarCartao(def.id, true));
  }
}

function definirStatus(id, status) {
  const agente = agentes[id];
  if (!agente) return;
  agente.status = status;
  const selo = el('status-' + id);
  if (selo) {
    selo.className = 'status status-' + status;
    selo.textContent = rotuloStatus(status);
  }
}

function falar(agente, fala, horario) {
  el('dialogo-cor').style.background = agente.cor;
  el('dialogo-nome').textContent = agente.nome;
  el('dialogo-classe').textContent = agente.classe;
  el('dialogo-hora').textContent = horario || '';
  el('dialogo-fala').textContent = fala;
}

function atualizarMetricas(metricas) {
  if (!metricas) return;
  if (metricas.cenarios) el('m-cenarios').textContent = metricas.cenarios;
  if (metricas.tempo) el('m-tempo').textContent = metricas.tempo;
  if (metricas.ci) el('m-ci').textContent = metricas.ci;
  if (metricas.estado) el('m-estado').textContent = metricas.estado;
}

/* Tempo por etapa, mesma regra de scripts/medir-etapas.js:
   duracao so de horario registrado, resto e nao registrado. */
function minutosDoDia(horario) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(horario || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function formatarDuracao(segundos) {
  if (segundos == null) return 'não registrado';
  if (segundos < 60) return segundos + 's';
  const min = Math.floor(segundos / 60), seg = segundos % 60;
  return seg ? min + 'min ' + seg + 's' : min + 'min';
}
function montarTempos() {
  const lista = el('tempos-etapa');
  lista.textContent = '';
  const eventos = rodadaAtual.eventos;
  eventos.forEach((ev, i) => {
    let segundos = null, fonte = 'sem horário registrado no evento';
    if (ev.inicio && ev.fim) {
      const d = (Date.parse(ev.fim) - Date.parse(ev.inicio)) / 1000;
      if (Number.isFinite(d) && d >= 0) { segundos = Math.round(d); fonte = 'início e fim registrados'; }
    } else if (typeof ev.duracaoSegundos === 'number') {
      segundos = ev.duracaoSegundos; fonte = 'duração registrada no evento';
    } else {
      const atual = minutosDoDia(ev.horario);
      let j = i - 1;
      while (j >= 0 && minutosDoDia(eventos[j].horario) == null) j--;
      const anterior = j >= 0 ? minutosDoDia(eventos[j].horario) : null;
      if (atual != null && anterior != null && atual >= anterior) {
        segundos = (atual - anterior) * 60;
        fonte = 'segmento desde ' + eventos[j].etapa + ' (' + eventos[j].horario + ')' +
          (j < i - 1 ? ', incluindo etapas intermediárias sem horário' : '');
      } else if (atual != null) {
        fonte = 'horário registrado, sem anterior com horário';
      }
    }
    const li = document.createElement('li');
    if (segundos != null) li.className = 'medido';
    const etapa = document.createElement('span');
    etapa.className = 'etapa';
    etapa.textContent = ev.etapa + ' · ' + (agentes[ev.agente] ? agentes[ev.agente].nome : ev.agente);
    const duracao = document.createElement('span');
    duracao.className = 'duracao';
    duracao.textContent = formatarDuracao(segundos);
    const fonteEl = document.createElement('span');
    fonteEl.className = 'fonte-medida';
    fonteEl.textContent = fonte;
    li.append(etapa, duracao, fonteEl);
    lista.appendChild(li);
  });
}

function montarLinhaTempo() {
  const ol = el('linha-tempo');
  ol.textContent = '';
  const etapas = [];
  for (const ev of rodadaAtual.eventos) {
    if (!etapas.includes(ev.etapa)) etapas.push(ev.etapa);
  }
  for (const etapa of etapas) {
    const li = document.createElement('li');
    li.textContent = etapa;
    li.dataset.etapa = etapa;
    ol.appendChild(li);
  }
}

function atualizarLinhaTempo() {
  const eventos = rodadaAtual.eventos;
  const etapaAtual = indice >= 0 && eventos[indice] ? eventos[indice].etapa : null;
  const feitas = new Set(eventos.slice(0, Math.max(indice, 0)).map((e) => e.etapa));
  for (const li of el('linha-tempo').children) {
    li.classList.toggle('atual', li.dataset.etapa === etapaAtual && !terminou);
    li.classList.toggle('feita', feitas.has(li.dataset.etapa) || terminou);
  }
  const total = eventos.length;
  el('progresso-texto').textContent =
    'Evento ' + Math.max(indice + 1, 0) + ' de ' + total;
  el('barra-progresso').style.width =
    (total ? ((indice + 1) / total) * 100 : 0) + '%';
}

function adicionarAoFeed(ev) {
  el('feed-vazio').hidden = true;
  const agente = agentes[ev.agente];
  const li = document.createElement('li');
  li.style.borderLeftColor = agente ? agente.cor : '#2b3a7d';
  const quando = document.createElement('span');
  quando.className = 'quando';
  quando.textContent = ev.horario + ' ';
  const quem = document.createElement('span');
  quem.className = 'quem';
  quem.textContent = (agente ? agente.nome : ev.agente) + ' ';
  const etapa = document.createElement('span');
  etapa.className = 'etapa';
  etapa.textContent = ev.etapa;
  const fala = document.createElement('div');
  fala.textContent = ev.fala;
  li.append(quando, quem, etapa, fala);
  if (ev.link && ev.link.startsWith('https://github.com/')) {
    const a = document.createElement('a');
    a.href = ev.link; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'Abrir no GitHub';
    li.appendChild(a);
  }
  const feed = el('feed');
  feed.appendChild(li);
  feed.scrollTop = feed.scrollHeight;
}

/* ---------- O que cada agente faz e pensa, pelo evento real ---------- */
const PENSAMENTOS = {
  pensar: 'Analisando antes de agir: regra de negócio em dúvida vira pergunta, nunca invenção.',
  digitar: 'Trabalhando na estação e conferindo o conteúdo, não só se a tela carregou.',
  apontar: 'Conferindo item a item: esse teste passaria mesmo se estivesse quebrado?',
  carregar: 'Levando o pacote para o próximo da esteira, com a entrega registrada.',
  comemorar: 'Etapa concluída com evidência. Hora de entregar para o próximo.',
  dormir: 'Em prontidão: sem defeito para classificar, só acordo se algo quebrar.',
  acenar: 'Aguardando a decisão humana no portão. Sem aprovação, não tem merge.',
  idle: 'Esperando a vez na esteira.'
};
let cartaoAgenteId = null;
let cartaoFixado = false;

function atualizarPensamento(id, fazendo, pensando) {
  const a = agentes[id];
  if (!a) return;
  if (fazendo) a.fazendo = fazendo;
  if (pensando) a.pensando = pensando;
  if (cartaoAgenteId === id) preencherCartao(id);
}
function estadoTexto(a) {
  if (a.ativo && eventoAtual) return 'trabalhando agora neste evento do replay';
  return {
    aguardando: 'em espera', trabalhando: 'trabalhando', pensando: 'pensando',
    entregando: 'entregando', 'esperando-aprovacao': 'esperando aprovação',
    sucesso: 'concluído', aprovado: 'concluído', atencao: 'esperando aprovação',
    falha: 'falha registrada', desconectado: 'desconectado, sem sinal'
  }[a.status] || a.status;
}
function preencherCartao(id) {
  const a = agentes[id];
  const cartao = el('cartao-agente');
  cartao.textContent = '';
  const titulo = document.createElement('h3');
  titulo.textContent = a.nome;
  const sub = document.createElement('p');
  sub.className = 'classe-estado';
  sub.textContent = a.classe + ' · Estado: ' + estadoTexto(a);
  const dl = document.createElement('dl');
  for (const [rotulo, texto] of [
    ['Fazendo agora', a.fazendo],
    ['Pensando', a.pensando],
    ['Última entrega', a.ultimaEntrega]
  ]) {
    const div = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = rotulo;
    const dd = document.createElement('dd'); dd.textContent = texto;
    div.append(dt, dd); dl.appendChild(div);
  }
  cartao.append(titulo, sub, dl);
  if (cartaoFixado) {
    const nota = document.createElement('p');
    nota.className = 'fixado';
    nota.textContent = 'Cartão fixado. Clique em outro boneco ou aperte Esc para fechar.';
    cartao.appendChild(nota);
  }
  cartao.style.borderColor = a.cor;
  posicionarCartao();
}
function posicionarCartao() {
  if (!cartaoAgenteId) return;
  const a = agentes[cartaoAgenteId];
  const moldura = canvas.parentElement.getBoundingClientRect();
  const caixa = canvas.getBoundingClientRect();
  const escalaX = caixa.width / 960, escalaY = caixa.height / 540;
  const x = (caixa.left - moldura.left) + a.x * escalaX;
  const abaixo = a.y < 350;
  const y = (caixa.top - moldura.top) + (abaixo ? a.y + 48 : a.y - 58) * escalaY;
  const cartao = el('cartao-agente');
  const meia = Math.min(150, moldura.width / 2 - 8);
  cartao.style.left = Math.max(meia + 8, Math.min(moldura.width - meia - 8, x)) + 'px';
  cartao.classList.toggle('abaixo', abaixo);
  const altura = cartao.offsetHeight || 240;
  const topo = abaixo
    ? Math.min(y, moldura.height - altura - 24)
    : Math.max(y, altura + 22);
  cartao.style.top = topo + 'px';
}
function mostrarCartao(id, fixar) {
  cartaoAgenteId = id;
  cartaoFixado = Boolean(fixar);
  el('cartao-agente').hidden = false;
  for (const def of DEFINICOES) {
    el('party-' + def.id).classList.toggle('selecionado', def.id === id);
  }
  preencherCartao(id);
}
function esconderCartao() {
  cartaoAgenteId = null; cartaoFixado = false;
  el('cartao-agente').hidden = true;
  for (const def of DEFINICOES) el('party-' + def.id).classList.remove('selecionado');
}
function esconderCartaoSeNaoFixado() {
  if (!cartaoFixado) esconderCartao();
}
function agenteNaPosicao(evento) {
  const caixa = canvas.getBoundingClientRect();
  const x = (evento.clientX - caixa.left) * 960 / caixa.width;
  const y = (evento.clientY - caixa.top) * 540 / caixa.height;
  let melhor = null, menor = 58;
  for (const def of DEFINICOES) {
    const a = agentes[def.id];
    const d = Math.hypot(a.x - x, (a.y - 12) - y);
    if (d < menor) { menor = d; melhor = def.id; }
  }
  return melhor;
}
canvas.addEventListener('pointermove', (evento) => {
  if (evento.pointerType === 'touch') return;
  const id = agenteNaPosicao(evento);
  canvas.style.cursor = id ? 'pointer' : 'default';
  if (id && !cartaoFixado) mostrarCartao(id, false);
  else if (!id) esconderCartaoSeNaoFixado();
});
canvas.addEventListener('pointerleave', esconderCartaoSeNaoFixado);
canvas.addEventListener('click', (evento) => {
  const id = agenteNaPosicao(evento);
  if (id) {
    mostrarCartao(id, true);
    gerarEfeito('clique', agentes[id].x, agentes[id].y - 18, agentes[id].cor);
  } else {
    esconderCartao();
  }
});
document.addEventListener('keydown', (evento) => {
  if (evento.key === 'Escape') esconderCartao();
});
window.addEventListener('resize', posicionarCartao);

/* Efeitos ligados a estado ou evento: clique, entrega e celebração. */
const efeitos = [];
function gerarEfeito(tipo, x, y, cor, destino) {
  if (movimentoReduzido) return;
  efeitos.push({ tipo, x, y, cor, destino, idade: 0,
    duracao: tipo === 'pacote' ? 0.85 : tipo === 'confete' ? 1.15 : 0.55,
    sementes: Array.from({ length: tipo === 'confete' ? 22 : 10 }, (_, i) => i * 2.399) });
  if (efeitos.length > 14) efeitos.shift();
}
function desenharEfeitos(dt) {
  for (let i = efeitos.length - 1; i >= 0; i--) {
    const e = efeitos[i];
    e.idade += dt;
    const f = e.idade / e.duracao;
    if (f >= 1) { efeitos.splice(i, 1); continue; }
    if (e.tipo === 'clique') {
      ctx.strokeStyle = e.cor; ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - f;
      ctx.beginPath(); ctx.arc(e.x, e.y, 10 + f * 34, 0, Math.PI * 2); ctx.stroke();
      for (const s of e.sementes) {
        ret(e.x + Math.cos(s) * (14 + f * 38) - 2, e.y + Math.sin(s) * (14 + f * 38) - 2, 4, 4, e.cor);
      }
      ctx.globalAlpha = 1;
    } else if (e.tipo === 'pacote' && e.destino) {
      const x = e.x + (e.destino[0] - e.x) * f;
      const y = e.y + (e.destino[1] - e.y) * f - Math.sin(f * Math.PI) * 64;
      ctx.globalAlpha = 0.5; ret(x - 16, y - 13, 32, 26, '#ffe08a'); ctx.globalAlpha = 1;
      ret(x - 11, y - 9, 22, 18, '#f2c14e');
      ret(x - 11, y - 2, 22, 4, '#fff3c4'); ret(x - 2, y - 9, 4, 18, '#fff3c4');
    } else if (e.tipo === 'confete') {
      for (const s of e.sementes) {
        const x = e.x + Math.cos(s) * (18 + f * 72);
        const y = e.y - Math.sin(f * Math.PI) * 58 + f * f * 66 + Math.sin(s * 3) * 8;
        ctx.globalAlpha = 1 - f;
        ret(x, y, 5, 8, ['#f2c14e', '#3ddc84', '#4dd8ff', '#ff6b81'][Math.floor(s) % 4]);
      }
      ctx.globalAlpha = 1;
    }
  }
}

/* ---------- Carregar rodada: JSON primeiro, reserva depois ---------- */
async function carregarRodada(numero) {
  pararReplay();
  el('titulo-rodada').textContent = 'Carregando rodada ' + numero;
  try {
    const resposta = await fetch('../eventos/rodada-' + numero + '.json', { cache: 'no-store' });
    if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
    rodadaAtual = await resposta.json();
    fonteAtual = 'arquivo';
  } catch (erro) {
    rodadaAtual = RESERVA[numero];
    fonteAtual = 'embutida';
  }
  el('fonte-dados').textContent = fonteAtual === 'arquivo'
    ? 'Replay: arquivo eventos/rodada-' + numero + '.json'
    : 'Replay: cópia embutida de reserva, o arquivo de eventos não carregou';
  el('titulo-rodada').textContent =
    'Rodada ' + rodadaAtual.rodada + ': ' + rodadaAtual.titulo +
    ' (' + rodadaAtual.data.split('-').reverse().join('/') + ')';
  reiniciar();
}

function reiniciar() {
  if (modoAoVivo) { montarLinhaTempo(); montarTempos(); return; }
  pararReplay();
  indice = -1;
  eventoAtual = null;
  terminou = false;
  for (const def of DEFINICOES) {
    const a = agentes[def.id];
    a.x = def.casa[0]; a.y = def.casa[1];
    a.alvoX = a.x; a.alvoY = a.y;
    a.modo = def.id === 'diagnostico' ? 'dormir' : 'idle';
    a.pacote = false; a.ativo = false; a.velocidade = 0;
    a.fazendo = 'Aguardando o início da rodada na própria estação.';
    a.pensando = PENSAMENTOS[def.id === 'diagnostico' ? 'dormir' : 'idle'];
    a.ultimaEntrega = 'Nenhuma entrega registrada nesta rodada ainda.';
    definirStatus(def.id, 'aguardando');
    el('party-' + def.id).classList.remove('ativo');
  }
  esconderCartao();
  efeitos.length = 0;
  el('feed').textContent = '';
  el('feed-vazio').hidden = false;
  el('cartao-resultado').hidden = true;
  el('alerta-marco').hidden = true;
  el('m-cenarios').textContent = '-';
  el('m-tempo').textContent = '-';
  el('m-ci').textContent = '-';
  el('m-estado').textContent = 'pronto';
  falar(agentes.nexus,
    'Base pronta para a rodada ' + rodadaAtual.rodada + ': ' + rodadaAtual.tarefa +
    '. Aperte reproduzir para ver a party trabalhando.', '');
  montarLinhaTempo();
  montarTempos();
  atualizarLinhaTempo();
}

function pararReplay() {
  tocando = false;
  passoManual = false;
  el('btn-reproduzir').textContent = 'Reproduzir';
}

/* ---------- Execução de um evento ---------- */
function posicaoDestino(ev, agente) {
  if (ev.destino && ev.destino !== 'estacao' && agentes[ev.destino]) {
    const alvo = agentes[ev.destino];
    return [alvo.casa[0] - 52, alvo.casa[1] + 6];
  }
  return agente.casa;
}

function iniciarEvento(novoIndice) {
  if (modoAoVivo) return;
  const ev = rodadaAtual.eventos[novoIndice];
  if (!ev) { encerrarRodada(); return; }
  indice = novoIndice;
  const agente = agentes[ev.agente];
  for (const def of DEFINICOES) {
    agentes[def.id].ativo = def.id === ev.agente;
    el('party-' + def.id).classList.toggle('ativo', def.id === ev.agente);
  }
  definirStatus(ev.agente, ev.status || 'trabalhando');
  atualizarPensamento(ev.agente,
    ev.etapa + ': ' + ev.fala,
    PENSAMENTOS[ev.animacao] || PENSAMENTOS.digitar);
  falar(agente, ev.fala, ev.horario + ' · ' + ev.etapa);
  adicionarAoFeed(ev);
  atualizarMetricas(ev.metricas);
  atualizarLinhaTempo();

  // Alerta dourado quando a bola está com o Marco.
  const bolaComMarco = ev.entrega === 'marco' ||
    (ev.agente === 'marco' && ev.status === 'aguardando');
  el('alerta-marco').hidden = !bolaComMarco;
  if (bolaComMarco && ev.agente !== 'marco') agentes.marco.modo = 'acenar';

  const destino = posicaoDestino(ev, agente);
  agente.alvoX = destino[0]; agente.alvoY = destino[1];
  agente.pacote = ev.animacao === 'carregar';
  agente.modo = movimentoReduzido ? (ev.animacao || 'idle') : 'andar';
  if (movimentoReduzido) { agente.x = destino[0]; agente.y = destino[1]; }
  eventoAtual = { ev, progresso: 0, duracao: DURACAO_BASE / velocidade, fase: 0 };
}

function avancarEvento(dtMs) {
  if (!eventoAtual) return;
  eventoAtual.progresso += dtMs;
  const { ev } = eventoAtual;
  const agente = agentes[ev.agente];
  const fracao = eventoAtual.progresso / eventoAtual.duracao;

  if (eventoAtual.fase === 0 && fracao >= 0.34) {
    eventoAtual.fase = 1;
    agente.modo = ev.animacao || 'digitar';
    if (ev.animacao === 'carregar') agente.modo = 'andar';
    gerarEfeito('clique', agente.console[0], agente.console[1], agente.cor);
  }
  if (eventoAtual.fase === 1 && fracao >= 0.64 && ev.entrega &&
      ev.entrega !== ev.agente && agentes[ev.entrega]) {
    eventoAtual.fase = 2;
    const receptor = agentes[ev.entrega];
    agente.pacote = true;
    agente.modo = 'andar';
    agente.alvoX = receptor.casa[0] - 52;
    agente.alvoY = receptor.casa[1] + 6;
    atualizarPensamento(ev.agente,
      'Levando a entrega de ' + ev.etapa + ' para ' + receptor.nome + '.',
      PENSAMENTOS.carregar);
    atualizarPensamento(ev.entrega,
      'Aguardando a entrega de ' + ev.etapa + ' vinda de ' + agente.nome + '.',
      'Conferindo o que chega antes de assumir a próxima etapa.');
    if (movimentoReduzido) { agente.x = agente.alvoX; agente.y = agente.alvoY; }
  }
  if (fracao >= 1) finalizarEvento();
}

function finalizarEvento() {
  if (!eventoAtual) return;
  const { ev } = eventoAtual;
  const agente = agentes[ev.agente];
  eventoAtual = null;
  agente.pacote = false;
  if (ev.entrega && agentes[ev.entrega]) {
    const receptor = agentes[ev.entrega];
    receptor.pulso = 1;
    agente.ultimaEntrega = ev.etapa + ' entregue para ' + receptor.nome +
      ' (' + ev.horario + ').';
    atualizarPensamento(ev.agente,
      'Entrega de ' + ev.etapa + ' concluída para ' + receptor.nome + '. Voltando para a estação.',
      PENSAMENTOS.comemorar);
    gerarEfeito('pacote', agente.x, agente.y - 34, agente.cor,
      [receptor.x, receptor.y - 34]);
    if (cartaoAgenteId === ev.agente) preencherCartao(ev.agente);
  } else {
    agente.ultimaEntrega = ev.etapa + ' concluída (' + ev.horario + '), sem entrega para outro agente.';
    atualizarPensamento(ev.agente,
      ev.etapa + ' concluída. ' + ev.fala, PENSAMENTOS.comemorar);
  }
  if (ev.status === 'sucesso' || ev.status === 'aprovado') {
    gerarEfeito('confete', agente.x, agente.y - 52, agente.cor);
  }
  // Volta para a própria estação, menos quem fica de prontidão ou no portão.
  if (ev.animacao === 'dormir') {
    agente.modo = 'dormir';
    agente.alvoX = agente.casa[0]; agente.alvoY = agente.casa[1];
  } else if (ev.agente === 'marco' && ev.status === 'aguardando') {
    agente.modo = 'acenar';
  } else {
    agente.modo = 'andar';
    agente.alvoX = agente.casa[0]; agente.alvoY = agente.casa[1];
  }
  if (indice + 1 >= rodadaAtual.eventos.length) {
    encerrarRodada();
  } else if (tocando) {
    iniciarEvento(indice + 1);
  } else {
    passoManual = false;
  }
}

function encerrarRodada() {
  terminou = true;
  pararReplay();
  const r = rodadaAtual.resultado || {};
  const pendente = /aguardando/i.test(r.estado || '');
  const cartao = el('cartao-resultado');
  cartao.hidden = false;
  cartao.classList.toggle('pendente', pendente);
  el('resultado-titulo').textContent = pendente
    ? 'Rodada ' + rodadaAtual.rodada + ' aguardando o Marco'
    : 'Rodada ' + rodadaAtual.rodada + ' concluída';
  el('resultado-detalhe').textContent = r.detalhe || '';
  const lista = el('resultado-lista');
  lista.textContent = '';
  for (const texto of [
    'Estado: ' + (r.estado || '-'),
    'Cenários: ' + (r.cenarios || '-'),
    'Tempo: ' + (r.tempo || '-'),
    'CI: ' + (r.ci || '-')
  ]) {
    const li = document.createElement('li');
    li.textContent = texto;
    lista.appendChild(li);
  }
  const relatorio = el('resultado-relatorio');
  relatorio.href = '../relatorios/rodada-' + rodadaAtual.rodada + '.md';
  const link = el('resultado-link');
  if (r.link && r.link.startsWith('https://github.com/')) {
    link.href = r.link; link.hidden = false;
  } else {
    link.hidden = true;
  }
  atualizarMetricas({ cenarios: r.cenarios, tempo: r.tempo, ci: r.ci, estado: r.estado });
  el('alerta-marco').hidden = !pendente;
  for (const def of DEFINICOES) {
    const a = agentes[def.id];
    a.ativo = pendente && def.id === 'marco';
    el('party-' + def.id).classList.toggle('ativo', a.ativo);
    if (pendente) {
      a.modo = def.id === 'marco' ? 'acenar'
        : def.id === 'diagnostico' ? 'dormir' : 'idle';
    } else if (def.id !== 'diagnostico') {
      a.modo = 'comemorar';
    }
  }
  for (const def of DEFINICOES) {
    if (def.id === 'diagnostico') definirStatus(def.id, 'aguardando');
    else if (def.id === 'marco' && pendente) definirStatus(def.id, 'atencao');
    else definirStatus(def.id, pendente ? 'sucesso' : 'aprovado');
  }
  for (const def of DEFINICOES) {
    const a = agentes[def.id];
    if (pendente && def.id === 'marco') {
      atualizarPensamento(def.id, 'Revisando o pacote no portão de aprovação.',
        PENSAMENTOS.acenar);
    } else if (def.id !== 'diagnostico') {
      atualizarPensamento(def.id,
        pendente ? 'Etapa entregue, aguardando a decisão do Marco.' : 'Rodada concluída e aprovada.',
        pendente ? 'Trabalho feito e provado. A palavra final é do Marco.' : PENSAMENTOS.comemorar);
    }
  }
  if (!pendente) gerarEfeito('confete', agentes.nexus.x, agentes.nexus.y - 60, '#f2c14e');
  atualizarLinhaTempo();
  cartao.scrollIntoView({ block: 'nearest', behavior: movimentoReduzido ? 'auto' : 'smooth' });
}

/* ---------- Desenho da base espacial em pixel art ---------- */
const estrelas = Array.from({ length: 80 }, (_, i) => ({
  x: 380 + ((i * 67) % 200), y: 26 + ((i * 41) % 100),
  r: (i % 3) + 1, fase: i * 0.7
}));
const particulas = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 89) % 960, y: 200 + ((i * 67) % 330), v: 6 + (i % 5) * 3, fase: i
}));

function ret(x, y, w, h, cor) {
  ctx.fillStyle = cor;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function desenharCenario(t) {
  // Parede e chão.
  ret(0, 0, 960, 210, '#1a2450');
  ret(0, 210, 960, 330, '#141c42');
  for (let x = 0; x < 960; x += 80) ret(x, 0, 3, 210, '#232f66');
  ret(0, 204, 960, 8, '#2b3a7d');
  for (let i = 0; i < 9; i++) {
    const y = 228 + i * 38;
    ret(0, y, 960, 2, i % 2 ? '#1b2656' : '#101736');
  }
  for (let x = -200; x < 1160; x += 96) {
    ctx.strokeStyle = '#1b2656'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 210); ctx.lineTo(x - 120, 540); ctx.stroke();
  }
  // Janela central com estrelas e planeta.
  ret(372, 18, 216, 118, '#05081c');
  ctx.strokeStyle = '#4a5db0'; ctx.lineWidth = 6;
  ctx.strokeRect(372, 18, 216, 118);
  ret(476, 18, 6, 118, '#4a5db0');
  for (const e of estrelas) {
    const brilho = movimentoReduzido ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(t * 1.6 + e.fase));
    ctx.globalAlpha = brilho;
    ret(e.x, e.y, e.r + 1, e.r + 1, '#dfe9ff');
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2e7fb8';
  ctx.beginPath(); ctx.arc(540, 104, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3ddc84';
  ctx.beginPath(); ctx.arc(530, 94, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(552, 112, 7, 0, Math.PI * 2); ctx.fill();
  // Telões laterais da parede.
  desenharTelao(36, 26, t, '#4dd8ff');
  desenharTelao(756, 26, t + 2, '#3ddc84');
  // Partículas discretas subindo.
  if (!movimentoReduzido) {
    for (const p of particulas) {
      const y = 540 - ((540 - p.y + t * p.v) % 330);
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(t * 2 + p.fase);
      ret(p.x + Math.sin(t + p.fase) * 6, y, 3, 3, '#9fd8ff');
    }
    ctx.globalAlpha = 1;
  }
}

function desenharTelao(x, y, t, cor) {
  ret(x, y, 168, 92, '#0a1030');
  ctx.strokeStyle = '#4a5db0'; ctx.lineWidth = 4;
  ctx.strokeRect(x, y, 168, 92);
  for (let i = 0; i < 5; i++) {
    const largura = 40 + 90 * Math.abs(Math.sin(t * 0.9 + i * 1.3));
    ret(x + 12, y + 12 + i * 16, largura, 7, i % 2 ? cor : '#5a6db8');
  }
}

function desenharCabos(t) {
  const origem = agentes.nexus.console;
  for (const def of DEFINICOES) {
    if (def.id === 'nexus' || def.id === 'marco') continue;
    const a = agentes[def.id];
    ctx.strokeStyle = a.ativo ? a.cor : '#2b3a7d';
    ctx.lineWidth = a.ativo ? 4 : 3;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = movimentoReduzido ? 0 : -t * 46;
    ctx.beginPath();
    ctx.moveTo(origem[0], origem[1] + 58);
    ctx.quadraticCurveTo(
      (origem[0] + def.console[0]) / 2,
      Math.max(origem[1], def.console[1]) + 92,
      def.console[0], def.console[1] + 52);
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

/* Consoles animados, um desenho por tipo de estação. */
function desenharConsole(def, t) {
  const [cx, cy] = def.console;
  const a = agentes[def.id];
  if (def.tela === 'portao') { desenharPortao(cx, cy, t, a); return; }
  const w = def.tela === 'radar' ? 150 : 118;
  const h = 74;
  const x = cx - w / 2, y = cy - h / 2;
  if (a.ativo) {
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(t * 5);
    ret(x - 8, y - 8, w + 16, h + 30, def.cor);
    ctx.globalAlpha = 1;
  }
  ret(x, y, w, h, '#0d1430');
  ctx.strokeStyle = a.ativo ? def.cor : '#4a5db0';
  ctx.lineWidth = 4; ctx.strokeRect(x, y, w, h);
  ret(x + 8, y + h + 4, w - 16, 12, '#232f66');       // mesa
  ret(x + 14, y + h + 16, 10, 16, '#1a2450');          // pés
  ret(x + w - 24, y + h + 16, 10, 16, '#1a2450');
  const sx = x + 10, sy = y + 10, sw = w - 20, sh = h - 20;
  if (a.ativo && a.modo === 'digitar' && !movimentoReduzido) {
    ctx.globalAlpha = 0.16 + 0.12 * Math.abs(Math.sin(t * 9));
    ret(x - 4, y - 4, w + 8, h + 8, def.cor);
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
  ret(sx, sy, sw, sh, '#071022');
  const tt = movimentoReduzido ? 1.2 : t;
  if (def.tela === 'codigo' || def.tela === 'card') {
    for (let i = 0; i < 6; i++) {
      const desloc = (tt * 26 + i * 15) % (sh + 16);
      const largura = 26 + ((i * 37) % Math.max(sw - 40, 30));
      ret(sx + 6 + (i % 3) * 10, sy + sh - desloc, largura, 6,
        i % 3 === 0 ? def.cor : '#7f9cc9');
    }
    if (def.tela === 'card') ret(sx + sw - 26, sy + 6, 18, 24, '#f2c14e');
  } else if (def.tela === 'checklist') {
    for (let i = 0; i < 4; i++) {
      const yy = sy + 6 + i * 13;
      const feito = ((tt * 0.7 + i * 0.4) % 2.4) > i * 0.45;
      ctx.strokeStyle = '#7f9cc9'; ctx.lineWidth = 2;
      ctx.strokeRect(sx + 6, yy, 9, 9);
      if (feito) {
        ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx + 7, yy + 5); ctx.lineTo(sx + 10, yy + 8);
        ctx.lineTo(sx + 15, yy + 1); ctx.stroke();
      }
      ret(sx + 22, yy + 2, sw - 34, 5, feito ? '#b388ff' : '#43548f');
    }
  } else if (def.tela === 'navegador') {
    ret(sx, sy, sw, 11, '#232f66');
    ret(sx + 5, sy + 3, 6, 6, '#ff6b6b');
    ret(sx + 15, sy + 3, 6, 6, '#f2c14e');
    ret(sx + 25, sy + 3, 6, 6, '#3ddc84');
    ret(sx + 8, sy + 20, sw - 16, 7, '#43548f');
    ret(sx + 8, sy + 33, (sw - 16) * (0.25 + 0.7 * Math.abs(Math.sin(tt * 0.8))), 9, '#3ddc84');
  } else if (def.tela === 'alvo') {
    const mx = sx + sw / 2, my = sy + sh / 2;
    for (const [r, cor] of [[24, '#ff6b81'], [17, '#ffffff'], [10, '#ff6b81'], [4, '#f2c14e']]) {
      ctx.fillStyle = cor;
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.fill();
    }
    const ang = tt * 1.7;
    ret(mx + Math.cos(ang) * 30 - 2, my + Math.sin(ang) * 20 - 2, 5, 5, '#ffe08a');
  } else if (def.tela === 'batimento') {
    ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let px = 0; px <= sw; px += 4) {
      const fase = ((px / sw) * 3 + tt * 0.9) % 1;
      const pico = fase < 0.12 ? -16 * Math.sin(fase / 0.12 * Math.PI) : 0;
      const yy = sy + sh / 2 + pico + Math.sin(px * 0.4 + tt * 3) * 1.5;
      if (px === 0) ctx.moveTo(sx + px, yy); else ctx.lineTo(sx + px, yy);
    }
    ctx.stroke();
  } else if (def.tela === 'radar') {
    const mx = sx + sw / 2, my = sy + sh / 2;
    ctx.strokeStyle = '#2f7d4f'; ctx.lineWidth = 2;
    for (const r of [10, 19, 27]) {
      ctx.beginPath(); ctx.arc(mx, my, r, 0, Math.PI * 2); ctx.stroke();
    }
    const ang = tt * 1.9;
    ctx.strokeStyle = '#3ddc84'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(ang) * 28, my + Math.sin(ang) * 28); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const pa = i * 1.7 + 0.6;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(tt * 2 + i));
      ret(mx + Math.cos(pa) * (12 + i * 4) - 2, my + Math.sin(pa) * (10 + i * 3) - 2, 5, 5, '#f2c14e');
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function desenharPortao(cx, cy, t, marco) {
  const x = cx - 52, y = cy - 96, w = 104, h = 168;
  const pendente = !el('alerta-marco').hidden;
  if (pendente && !movimentoReduzido) {
    ctx.globalAlpha = 0.22 + 0.16 * Math.sin(t * 4.5);
    ret(x - 12, y - 12, w + 24, h + 24, '#f2c14e');
    ctx.globalAlpha = 1;
  }
  ret(x, y, 14, h, '#b8860b');
  ret(x + w - 14, y, 14, h, '#b8860b');
  ret(x - 6, y - 16, w + 12, 20, '#d4a017');
  ret(x + 14, y + 4, w - 28, h - 4, pendente ? '#3a2c05' : '#101736');
  for (let i = 0; i < 4; i++) ret(x + 24 + i * 18, y + 8, 5, h - 16, '#8a6d1f');
  // Estrela do portão.
  ctx.fillStyle = pendente ? '#ffe08a' : '#8a6d1f';
  ctx.beginPath();
  const mx = cx, my = y - 34;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 8 : 18;
    const ang = -Math.PI / 2 + i * Math.PI / 5;
    const px = mx + Math.cos(ang) * r, py = my + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  if (marco.ativo) {
    ctx.globalAlpha = 0.3;
    ret(x - 6, y - 6, w + 12, h + 12, '#ffd700');
    ctx.globalAlpha = 1;
  }
}

/* Personagem pixel art original desenhado em código.
   Modos: idle, andar, digitar, apontar, carregar, comemorar,
   pensar, dormir e acenar. */
function desenharPersonagem(a, t) {
  const andando = a.modo === 'andar';
  const tt = movimentoReduzido ? 0 : t;
  let pulo = 0;
  if (a.modo === 'comemorar' && !movimentoReduzido) {
    pulo = Math.abs(Math.sin(tt * 7 + a.fase)) * 14;
  }
  const respira = movimentoReduzido ? 0 : Math.sin(tt * 2.2 + a.fase) * 1.6;
  const balanco = andando && !movimentoReduzido ? Math.abs(Math.sin(a.fasePasso)) * 3 : 0;
  const x = a.x;
  const baseY = a.y - pulo - balanco;
  const dormindo = a.modo === 'dormir';

  // Sombra e anel do agente ativo.
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  ctx.beginPath(); ctx.ellipse(x, a.y + 30, 24, 7, 0, 0, Math.PI * 2); ctx.fill();
  if (a.ativo) {
    const r = 34 + (movimentoReduzido ? 0 : Math.sin(tt * 5) * 4);
    ctx.strokeStyle = a.cor; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(x, a.y + 30, r, 10, 0, 0, Math.PI * 2); ctx.stroke();
    // Holofote sobre quem está agindo.
    const grad = ctx.createLinearGradient(x, baseY - 150, x, baseY + 30);
    grad.addColorStop(0, 'rgba(255,240,180,.28)');
    grad.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 12, baseY - 150); ctx.lineTo(x + 12, baseY - 150);
    ctx.lineTo(x + 44, baseY + 32); ctx.lineTo(x - 44, baseY + 32);
    ctx.closePath(); ctx.fill();
  }
  if (cartaoAgenteId === a.id) {
    ctx.strokeStyle = '#4dd8ff'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 6]);
    ctx.beginPath(); ctx.ellipse(x, a.y + 30, 43, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (a.pulso > 0) {
    ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3;
    ctx.globalAlpha = a.pulso;
    ctx.beginPath();
    ctx.ellipse(x, a.y + 28, 30 + (1 - a.pulso) * 26, 9 + (1 - a.pulso) * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const passo = andando && !movimentoReduzido ? Math.sin(a.fasePasso) : 0;
  const cabecaY = baseY - 44 + respira + (dormindo ? 7 : 0);

  // Pernas e botas, alternando no ciclo de caminhada.
  const pernaEsq = passo * 9, pernaDir = -passo * 9;
  ret(x - 11 + pernaEsq * 0.4, baseY + 6, 9, 17 - Math.max(pernaEsq, 0) * 0.5, '#26306b');
  ret(x + 3 + pernaDir * 0.4, baseY + 6, 9, 17 - Math.max(pernaDir, 0) * 0.5, '#1d2656');
  ret(x - 13 + pernaEsq, baseY + 22, 13, 7, '#11162e');
  ret(x + 1 + pernaDir, baseY + 22, 13, 7, '#11162e');

  // Corpo com a cor da classe e cinto.
  ret(x - 16, baseY - 22 + respira, 32, 30, a.cor);
  ret(x - 16, baseY - 22 + respira, 32, 6, a.escura);
  ret(x - 16, baseY + 1 + respira, 32, 6, '#20264a');
  ret(x - 4, baseY + 1 + respira, 8, 6, '#f2c14e');
  ret(x - 3, baseY - 14 + respira, 6, 10, '#ffffff');

  // Braços conforme o modo.
  const ombroY = baseY - 18 + respira;
  let maoEsq, maoDir;
  if (a.modo === 'digitar') {
    const dig = movimentoReduzido ? 0 : Math.sin(tt * 16 + a.fase) * 4;
    maoEsq = [x - 24, ombroY + 16 + dig];
    maoDir = [x + 24, ombroY + 16 - dig];
  } else if (a.modo === 'apontar' || a.modo === 'pensar') {
    maoEsq = [x - 23, ombroY + 18];
    maoDir = [x + 27, ombroY - 16];
  } else if (a.modo === 'comemorar') {
    maoEsq = [x - 27, ombroY - 20];
    maoDir = [x + 27, ombroY - 20];
  } else if (a.modo === 'acenar') {
    const onda = movimentoReduzido ? 0 : Math.sin(tt * 9 + a.fase) * 7;
    maoEsq = [x - 23, ombroY + 18];
    maoDir = [x + 26 + onda, ombroY - 24];
  } else if (a.pacote || a.modo === 'carregar') {
    maoEsq = [x - 13, ombroY + 20];
    maoDir = [x + 13, ombroY + 20];
  } else if (dormindo) {
    maoEsq = [x - 20, ombroY + 22];
    maoDir = [x + 20, ombroY + 22];
  } else {
    const bal = andando && !movimentoReduzido ? passo * 8 : respira;
    maoEsq = [x - 23, ombroY + 18 + bal];
    maoDir = [x + 23, ombroY + 18 - bal];
  }
  desenharBraco(x - 15, ombroY, maoEsq, a);
  desenharBraco(x + 15, ombroY, maoDir, a);

  // Pacote de dados luminoso nas mãos.
  if (a.pacote) {
    const py = ombroY + 8 + (movimentoReduzido ? 0 : Math.sin(tt * 6) * 2);
    ctx.globalAlpha = 0.45;
    ret(x - 17, py - 6, 34, 30, '#ffe08a');
    ctx.globalAlpha = 1;
    ret(x - 12, py, 24, 19, '#f2c14e');
    ret(x - 12, py + 7, 24, 5, '#fff3c4');
    ret(x - 3, py, 6, 19, '#fff3c4');
  }

  // Cabeça, rosto e acessório da classe.
  ret(x - 14, cabecaY, 28, 26, a.pele);
  ret(x - 14, cabecaY, 28, 8, a.cabelo);
  const olhar = dormindo ? 0
    : movimentoReduzido ? a.direcao * 2
    : Math.round(Math.sin(tt * 0.7 + a.fase * 2) * 3);
  if (dormindo) {
    ret(x - 9, cabecaY + 15, 7, 2, '#26306b');
    ret(x + 3, cabecaY + 15, 7, 2, '#26306b');
  } else {
    ret(x - 8 + olhar, cabecaY + 13, 4, 6, '#141a38');
    ret(x + 4 + olhar, cabecaY + 13, 4, 6, '#141a38');
  }
  ret(x - 4, cabecaY + 21, 8, 2, a.modo === 'comemorar' ? '#7a2d12' : '#9c6644');
  desenharAcessorio(a, x, cabecaY, tt);

  // Balões de estado ligados ao modo atual do agente ativo.
  if (a.ativo && ['digitar', 'apontar', 'carregar'].includes(a.modo)) {
    const flutua = movimentoReduzido ? 0 : Math.sin(tt * 3.4 + a.fase) * 3;
    const bx = x + 34, by = cabecaY - 18 + flutua;
    ctx.fillStyle = 'rgba(255,255,255,.96)';
    ctx.beginPath(); ctx.ellipse(bx, by, 21, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 18, cabecaY - 2 + flutua, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 12, cabecaY + 4 + flutua, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20304d'; ctx.font = 'bold 15px Arial'; ctx.textAlign = 'center';
    const simbolo = a.modo === 'digitar' ? '···' : a.modo === 'apontar' ? '?' : '→';
    ctx.fillText(simbolo, bx, by + 5);
  }
  if (a.modo === 'pensar') {
    const flutua = movimentoReduzido ? 0 : Math.sin(tt * 3 + a.fase) * 4;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + 26, cabecaY - 16 + flutua, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20304d';
    ctx.font = 'bold 19px Arial'; ctx.textAlign = 'center';
    ctx.fillText('?', x + 26, cabecaY - 9 + flutua);
  }
  if (dormindo) {
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 16px Arial'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const sobe = movimentoReduzido ? i * 12 : ((tt * 14 + i * 16) % 44);
      ctx.globalAlpha = 1 - sobe / 48;
      ctx.fillText('Z', x + 20 + sobe * 0.35, cabecaY - 4 - sobe);
    }
    ctx.globalAlpha = 1;
  }
  if (a.id === 'marco' && !el('alerta-marco').hidden) {
    const flutua = movimentoReduzido ? 0 : Math.abs(Math.sin(tt * 5)) * 7;
    ctx.fillStyle = '#f2c14e';
    ctx.beginPath(); ctx.arc(x, cabecaY - 26 - flutua, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2c05';
    ctx.font = 'bold 18px Arial'; ctx.textAlign = 'center';
    ctx.fillText('!', x, cabecaY - 19 - flutua);
  }

  // Placa com nome e ponto de status, sempre legível.
  ctx.font = 'bold 14px Arial';
  const largura = Math.max(ctx.measureText(a.nome).width + 30, 62);
  const placaY = a.y + 38;
  ret(x - largura / 2, placaY, largura, 21, 'rgba(7,11,29,.88)');
  ctx.strokeStyle = a.ativo ? a.cor : '#43548f'; ctx.lineWidth = 2;
  ctx.strokeRect(x - largura / 2, placaY, largura, 21);
  const corStatus = {
    aguardando: '#aab4e0', trabalhando: '#4dd8ff', pensando: '#b388ff',
    entregando: '#ff9f43', 'esperando-aprovacao': '#f2c14e',
    sucesso: '#3ddc84', aprovado: '#3ddc84', atencao: '#f2c14e',
    falha: '#ff6b6b', desconectado: '#8a93b8'
  }[a.status] || '#aab4e0';
  ctx.fillStyle = corStatus;
  ctx.beginPath(); ctx.arc(x - largura / 2 + 11, placaY + 10.5, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eef1ff'; ctx.textAlign = 'center';
  ctx.fillText(a.nome, x + 7, placaY + 15);
}

function desenharBraco(ombroX, ombroY, mao, a) {
  ctx.strokeStyle = a.escura; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ombroX, ombroY); ctx.lineTo(mao[0], mao[1]); ctx.stroke();
  ctx.fillStyle = a.pele;
  ctx.beginPath(); ctx.arc(mao[0], mao[1], 5.5, 0, Math.PI * 2); ctx.fill();
}

function desenharAcessorio(a, x, cabecaY, tt) {
  if (a.acessorio === 'antena') {
    ret(x - 2, cabecaY - 16, 4, 16, '#8a9bd6');
    ctx.fillStyle = movimentoReduzido || Math.sin(tt * 6) > 0 ? '#ffe08a' : '#b8860b';
    ctx.beginPath(); ctx.arc(x, cabecaY - 20, 6, 0, Math.PI * 2); ctx.fill();
    ret(x - 14, cabecaY + 10, 28, 4, '#20304d');
  } else if (a.acessorio === 'bone') {
    ret(x - 15, cabecaY - 5, 30, 9, a.cor);
    ret(x + 6, cabecaY + 3, 16, 5, a.escura);
  } else if (a.acessorio === 'capacete') {
    ret(x - 16, cabecaY - 7, 32, 11, '#f2c14e');
    ret(x - 19, cabecaY + 3, 38, 5, '#d4a017');
  } else if (a.acessorio === 'oculos') {
    ctx.strokeStyle = '#141a38'; ctx.lineWidth = 3;
    ctx.strokeRect(x - 12, cabecaY + 10, 10, 10);
    ctx.strokeRect(x + 2, cabecaY + 10, 10, 10);
  } else if (a.acessorio === 'fone') {
    ret(x - 18, cabecaY + 4, 7, 16, '#ff9f43');
    ret(x + 11, cabecaY + 4, 7, 16, '#ff9f43');
    ret(x - 16, cabecaY - 6, 32, 6, '#a85b12');
  } else if (a.acessorio === 'lupa') {
    ctx.strokeStyle = '#dfe6ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x + 19, cabecaY + 22, 9, 0, Math.PI * 2); ctx.stroke();
    ret(x + 24, cabecaY + 28, 4, 10, '#8a6d1f');
  } else if (a.acessorio === 'cruz') {
    ret(x - 3, cabecaY - 12, 6, 14, '#ffffff');
    ret(x - 8, cabecaY - 8, 16, 6, '#ffffff');
    ret(x - 14, cabecaY - 2, 28, 5, '#ffffff');
  } else if (a.acessorio === 'coroa') {
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.moveTo(x - 15, cabecaY - 2); ctx.lineTo(x - 15, cabecaY - 16);
    ctx.lineTo(x - 6, cabecaY - 7); ctx.lineTo(x, cabecaY - 19);
    ctx.lineTo(x + 6, cabecaY - 7); ctx.lineTo(x + 15, cabecaY - 16);
    ctx.lineTo(x + 15, cabecaY - 2); ctx.closePath(); ctx.fill();
  }
}

/* ---------- Laço principal: movimento e cena ---------- */
let ultimoQuadro = performance.now();
function laco(agora) {
  const dt = Math.min((agora - ultimoQuadro) / 1000, 0.05);
  ultimoQuadro = agora;
  const t = agora / 1000;

  if (!modoAoVivo && eventoAtual && (tocando || passoManual)) {
    avancarEvento(dt * 1000);
  }
  for (const def of DEFINICOES) {
    const a = agentes[def.id];
    if (a.pulso > 0) a.pulso = Math.max(0, a.pulso - dt * 1.4);
    const dx = a.alvoX - a.x, dy = a.alvoY - a.y;
    const distancia = Math.hypot(dx, dy);
    const pausado = !modoAoVivo && eventoAtual && !tocando && !passoManual && a.ativo;
    if (distancia > 3 && !pausado) {
      if (movimentoReduzido) {
        a.x = a.alvoX; a.y = a.alvoY; a.velocidade = 0;
      } else {
        // Acelera ao sair e desacelera ao chegar: sem teleporte e
        // sem deslizar, o ciclo de passos acompanha a distância.
        const teto = 215 * (modoAoVivo ? 1 : velocidade);
        const alvoVel = Math.min(teto, 55 + distancia * 1.15);
        a.velocidade += (alvoVel - a.velocidade) * Math.min(1, dt * 7);
        const passo = Math.min(distancia, a.velocidade * dt);
        a.x += (dx / distancia) * passo;
        a.y += (dy / distancia) * passo;
        a.fasePasso += passo * 0.16;
        if (Math.abs(dx) > 4) a.direcao = dx > 0 ? 1 : -1;
        if (a.modo !== 'andar' && !a.ativo) a.modo = 'andar';
      }
    } else if (distancia <= 3 && a.modo === 'andar' && !a.ativo) {
      a.velocidade = 0;
      a.modo = def.id === 'diagnostico' ? 'dormir'
        : def.id === 'marco' && !el('alerta-marco').hidden ? 'acenar' : 'idle';
    }
  }

  desenharCenario(t);
  desenharCabos(t);
  for (const def of DEFINICOES) desenharConsole(def, t);
  const ordenados = [...DEFINICOES].sort((p, q) => agentes[p.id].y - agentes[q.id].y);
  for (const def of ordenados) desenharPersonagem(agentes[def.id], t);
  desenharEfeitos(movimentoReduzido ? 0 : dt);
  if (cartaoAgenteId) posicionarCartao();
  requestAnimationFrame(laco);
}

/* ---------- Controles do replay ---------- */
el('btn-reproduzir').addEventListener('click', () => {
  if (!rodadaAtual) return;
  if (terminou) reiniciar();
  tocando = true;
  passoManual = false;
  el('btn-reproduzir').textContent = 'Reproduzindo';
  if (!eventoAtual) iniciarEvento(indice + 1);
});
el('btn-pausar').addEventListener('click', () => {
  pararReplay();
  if (eventoAtual) {
    falar(agentes[eventoAtual.ev.agente],
      eventoAtual.ev.fala + ' (replay pausado, aperte reproduzir para continuar)',
      eventoAtual.ev.horario + ' · ' + eventoAtual.ev.etapa);
  }
});
el('btn-proximo').addEventListener('click', () => {
  if (!rodadaAtual || terminou) return;
  tocando = false;
  el('btn-reproduzir').textContent = 'Reproduzir';
  if (eventoAtual) {
    const proximo = indice + 1;
    finalizarEvento();
    if (!terminou && proximo < rodadaAtual.eventos.length) {
      passoManual = true;
      iniciarEvento(proximo);
    }
  } else {
    passoManual = true;
    iniciarEvento(indice + 1);
  }
});
el('btn-reiniciar').addEventListener('click', () => {
  if (rodadaAtual) reiniciar();
});
el('seletor-rodada').addEventListener('change', (e) => carregarRodada(e.target.value));
el('seletor-velocidade').addEventListener('change', (e) => {
  velocidade = Number(e.target.value) || 1;
  if (eventoAtual) {
    const fracao = eventoAtual.progresso / eventoAtual.duracao;
    eventoAtual.duracao = DURACAO_BASE / velocidade;
    eventoAtual.progresso = fracao * eventoAtual.duracao;
  }
});

/* ---------- GitHub ao vivo: API pública, sem token ---------- */
const API_GITHUB = 'https://api.github.com/repos/Marcojr1993/nexus-piloto-orquestrador';
const INTERVALO_GITHUB = 15000;
let ultimoDadoBom = null;
let proximaConsultaGithub = Date.now() + INTERVALO_GITHUB;
// Cache ETag por rota: consulta condicional que volta 304 não conta
// no limite da API pública sem token, então 15s cabe sem estourar.
const cacheGithub = {};

function textoSeguro(valor) {
  return valor == null ? '' : String(valor);
}
function linkGithub(url, rotulo) {
  const a = document.createElement('a');
  a.textContent = rotulo;
  if (typeof url === 'string' && url.startsWith('https://github.com/')) {
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
  }
  return a;
}
function horaLocal(iso) {
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? textoSeguro(iso)
    : data.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

async function buscarGithub(caminho) {
  const cabecalhos = { Accept: 'application/vnd.github+json' };
  const guardado = cacheGithub[caminho];
  if (guardado && guardado.etag) cabecalhos['If-None-Match'] = guardado.etag;
  const resposta = await fetch(API_GITHUB + caminho, { headers: cabecalhos });
  if (resposta.status === 304 && guardado) return guardado.dados;
  if (resposta.status === 403 || resposta.status === 429) {
    const reset = resposta.headers.get('x-ratelimit-reset');
    const quando = reset
      ? ' O limite renova às ' + new Date(Number(reset) * 1000)
          .toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.'
      : '';
    throw new Error('Limite de consultas da API do GitHub atingido (sem token são poucas por hora).' + quando);
  }
  if (!resposta.ok) throw new Error('A API do GitHub respondeu HTTP ' + resposta.status + '.');
  const dados = await resposta.json();
  cacheGithub[caminho] = { etag: resposta.headers.get('etag'), dados };
  return dados;
}

function desenharGithub(dados) {
  const listaPrs = el('github-prs');
  listaPrs.textContent = '';
  if (!dados.prs.length) {
    const li = document.createElement('li');
    li.className = 'vazio';
    li.textContent = 'Nenhum pull request aberto agora.';
    listaPrs.appendChild(li);
  }
  for (const pr of dados.prs) {
    const li = document.createElement('li');
    li.appendChild(linkGithub(pr.html_url, '#' + pr.number + ' ' + textoSeguro(pr.title)));
    const meta = document.createElement('span');
    meta.className = 'github-meta';
    meta.textContent = 'Branch ' + textoSeguro(pr.head && pr.head.ref) +
      ', aberto em ' + horaLocal(pr.created_at);
    li.appendChild(meta);
    listaPrs.appendChild(li);
  }

  const caixaCommit = el('github-commit');
  caixaCommit.textContent = '';
  const commit = dados.commits[0];
  if (commit) {
    const mensagem = textoSeguro(commit.commit && commit.commit.message).split('\n')[0];
    caixaCommit.appendChild(linkGithub(commit.html_url,
      textoSeguro(commit.sha).slice(0, 7) + ' ' + mensagem));
    const meta = document.createElement('span');
    meta.className = 'github-meta';
    meta.textContent = 'Em ' + horaLocal(commit.commit && commit.commit.author &&
      commit.commit.author.date);
    caixaCommit.appendChild(meta);
  } else {
    caixaCommit.textContent = 'Nenhum commit retornado.';
  }

  const listaCi = el('github-ci');
  listaCi.textContent = '';
  const execucoes = (dados.ci && dados.ci.workflow_runs) || [];
  if (!execucoes.length) {
    const li = document.createElement('li');
    li.className = 'vazio';
    li.textContent = 'Nenhuma execução recente retornada.';
    listaCi.appendChild(li);
  }
  for (const run of execucoes) {
    const li = document.createElement('li');
    const estado = run.status !== 'completed' ? 'rodando'
      : run.conclusion === 'success' ? 'verde' : textoSeguro(run.conclusion || 'concluído');
    const selo = document.createElement('span');
    selo.className = estado === 'verde' ? 'ci-verde'
      : estado === 'rodando' ? 'ci-rodando' : 'ci-vermelho';
    selo.textContent = 'CI ' + estado + ' ';
    li.appendChild(selo);
    li.appendChild(linkGithub(run.html_url, textoSeguro(run.name || 'execução')));
    const meta = document.createElement('span');
    meta.className = 'github-meta';
    meta.textContent = 'Branch ' + textoSeguro(run.head_branch) +
      ', em ' + horaLocal(run.created_at);
    li.appendChild(meta);
    listaCi.appendChild(li);
  }
}

async function consultarGithub() {
  proximaConsultaGithub = Date.now() + INTERVALO_GITHUB;
  const erro = el('github-erro');
  try {
    const [prs, commits, ci] = await Promise.all([
      buscarGithub('/pulls?state=open'),
      buscarGithub('/commits?sha=main&per_page=1'),
      buscarGithub('/actions/runs?per_page=5')
    ]);
    ultimoDadoBom = { prs, commits, ci };
    desenharGithub(ultimoDadoBom);
    erro.hidden = true;
    el('github-hora').textContent = 'Última consulta às ' +
      new Date().toLocaleTimeString('pt-BR');
  } catch (e) {
    const rede = e instanceof TypeError;
    erro.textContent = (rede
      ? 'Não consegui alcançar a API do GitHub agora, pode ser a rede. '
      : e.message + ' ') +
      (ultimoDadoBom
        ? 'Mostrando o último dado bom, a cena continua funcionando.'
        : 'A cena e o replay continuam funcionando sem o GitHub.');
    erro.hidden = false;
    el('github-hora').textContent = 'Tentativa às ' +
      new Date().toLocaleTimeString('pt-BR') +
      (ultimoDadoBom ? ', mantendo o último dado bom' : ', sem dado ainda');
    if (!ultimoDadoBom) {
      for (const id of ['github-prs', 'github-ci']) {
        el(id).textContent = '';
        const li = document.createElement('li');
        li.className = 'vazio';
        li.textContent = 'Sem dado do GitHub nesta consulta.';
        el(id).appendChild(li);
      }
      el('github-commit').textContent = 'Sem dado do GitHub nesta consulta.';
    }
  }
}
el('btn-github').addEventListener('click', consultarGithub);
setInterval(() => {
  const resta = Math.max(0, Math.ceil((proximaConsultaGithub - Date.now()) / 1000));
  el('github-proxima').textContent = document.hidden
    ? 'Consulta pausada com a aba oculta.'
    : 'Próxima consulta em ' + resta + 's.';
  if (!document.hidden && Date.now() >= proximaConsultaGithub) consultarGithub();
}, 1000);

/* ---------- Cópia embutida de reserva ----------
   Só entra se o fetch do JSON falhar, e a tela avisa que é cópia
   embutida. O caminho principal é eventos/rodada-NNN.json. */
const RESERVA = {"001": {"rodada": "001", "titulo": "Login do Sauce Demo", "tarefa": "Automatizar os cenários de login do Sauce Demo com Playwright", "data": "2026-12-29", "resultado": {"cenarios": "4 de 4 verdes", "ci": "Verde em 38s", "detalhe": "Sucesso 2,4s, bloqueado 1,7s, senha inválida 1,8s, campos vazios 1,5s. Merge no commit 8c6edc4.", "estado": "Concluída, merge feito", "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/1", "tempo": "8,4s de execução"}, "eventos": [{"ordem": 1, "horario": "29/12/2026", "agente": "nexus", "etapa": "Orquestração", "status": "trabalhando", "animacao": "pensar", "destino": "estacao", "fala": "Rodada 001 aberta: login do Sauce Demo. Montei o BDD e espero a aprovação do Marco antes de virar código.", "entrega": "marco"}, {"ordem": 2, "horario": "29/12/2026", "agente": "marco", "etapa": "Aprovação do BDD", "status": "aprovado", "animacao": "acenar", "destino": "estacao", "fala": "BDD de login aprovado. Pode construir, com seletor mapeado na tela real e asserção de comportamento.", "entrega": "leitor"}, {"ordem": 3, "horario": "29/12/2026", "agente": "leitor", "etapa": "Mapeamento", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Seletores mapeados na tela real do Sauce Demo, todos por data-test. Nada de chute.", "entrega": "construtor"}, {"ordem": 4, "horario": "29/12/2026", "agente": "construtor", "etapa": "Construção", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Código construído: tests/login.spec.js com a página em pages/PaginaLogin.js. Cada teste roda sozinho.", "entrega": "revisor"}, {"ordem": 5, "horario": "29/12/2026", "agente": "revisor", "etapa": "Revisão", "status": "trabalhando", "animacao": "apontar", "destino": "estacao", "fala": "Checklist conferido item a item. A asserção valida comportamento, não só carregamento de tela.", "entrega": "executor"}, {"ordem": 6, "horario": "18:31", "agente": "executor", "etapa": "Execução", "status": "sucesso", "animacao": "digitar", "destino": "estacao", "fala": "Execução das 18:31: 4 cenários verdes em 8,4s. Sucesso 2,4s, bloqueado 1,7s, senha inválida 1,8s, campos vazios 1,5s.", "entrega": "fiscal", "metricas": {"cenarios": "4 de 4 verdes", "ci": "aguardando", "estado": "executado", "tempo": "8,4s"}}, {"ordem": 7, "horario": "29/12/2026", "agente": "diagnostico", "etapa": "Prontidão", "status": "aguardando", "animacao": "dormir", "destino": "estacao", "fala": "Nenhuma falha para diagnosticar nesta rodada. Fico em prontidão, só acordo se algo quebrar.", "entrega": null}, {"ordem": 8, "horario": "29/12/2026", "agente": "fiscal", "etapa": "Prova da asserção", "status": "sucesso", "animacao": "apontar", "destino": "estacao", "fala": "Prova feita: duas quebras de propósito e o teste falhou nas duas. Ele não passaria quebrado.", "entrega": "nexus"}, {"ordem": 9, "horario": "29/12/2026", "agente": "nexus", "etapa": "Evidências", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Evidências geradas: screenshots de cada cenário e o resumo em evidencias/rodada-001.txt.", "entrega": "construtor"}, {"ordem": 10, "horario": "29/12/2026", "agente": "construtor", "etapa": "Pull request", "status": "trabalhando", "animacao": "carregar", "destino": "marco", "fala": "Branch tarefa/001-login publicada e PR #1 aberto para a aprovação do Marco.", "entrega": "marco", "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/1"}, {"ordem": 11, "horario": "29/12/2026", "agente": "executor", "etapa": "CI", "status": "sucesso", "animacao": "apontar", "destino": "estacao", "fala": "CI verde em 38s na execução do GitHub Actions. A suíte prova o mesmo fora da máquina local.", "entrega": "marco", "metricas": {"cenarios": "4 de 4 verdes", "ci": "verde em 38s", "estado": "aguardando aprovação", "tempo": "8,4s"}, "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52622902266"}, {"ordem": 12, "horario": "29/12/2026", "agente": "marco", "etapa": "Aprovação final", "status": "aprovado", "animacao": "comemorar", "destino": "estacao", "fala": "Aprovado. Merge feito no commit 8c6edc4. Rodada 001 encerrada com prova e evidência.", "entrega": "nexus", "metricas": {"cenarios": "4 de 4 verdes", "ci": "verde em 38s", "estado": "merge feito", "tempo": "8,4s"}}, {"ordem": 13, "horario": "29/12/2026", "agente": "nexus", "etapa": "Encerramento", "status": "sucesso", "animacao": "comemorar", "destino": "estacao", "fala": "Missão cumprida, party. Login automatizado, provado e mergeado. Próxima rodada quando o Marco chamar.", "entrega": null}]}, "002": {"rodada": "002", "titulo": "Fluxo de compra do Sauce Demo", "tarefa": "Automatizar a compra completa no Sauce Demo conferindo o total com imposto", "data": "2026-12-29", "resultado": {"cenarios": "9 de 9 verdes", "ci": "Verde", "detalhe": "Total $32.39 conferido: mochila $29.99 mais imposto $2.40. PR #2 aberto, commit 4fed857.", "estado": "Aguardando aprovação do Marco, sem merge", "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/2", "tempo": "14,2s de execução"}, "eventos": [{"ordem": 1, "horario": "19:15", "agente": "marco", "etapa": "Aprovação do BDD", "status": "aprovado", "animacao": "acenar", "destino": "estacao", "fala": "BDD da compra aprovado às 19:15. Quero o total conferido centavo a centavo, com imposto.", "entrega": "leitor"}, {"ordem": 2, "horario": "29/12/2026", "agente": "leitor", "etapa": "Mapeamento", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Seletores do fluxo de compra mapeados na tela real: produto, carrinho, checkout e total.", "entrega": "construtor"}, {"ordem": 3, "horario": "29/12/2026", "agente": "construtor", "etapa": "Construção", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Código construído: tests/compra.spec.js com pages/PaginaCompra.js, somando a suíte do login.", "entrega": "revisor"}, {"ordem": 4, "horario": "29/12/2026", "agente": "revisor", "etapa": "Revisão", "status": "trabalhando", "animacao": "apontar", "destino": "estacao", "fala": "Checklist conferido: cenário negativo presente, total validado pelo conteúdo, não por retorno 200.", "entrega": "executor"}, {"ordem": 5, "horario": "19:16", "agente": "executor", "etapa": "Execução", "status": "sucesso", "animacao": "digitar", "destino": "estacao", "fala": "Execução das 19:16: 9 de 9 verdes em 14,2s. Total $32.39 conferido, mochila $29.99 mais imposto $2.40.", "entrega": "fiscal", "metricas": {"cenarios": "9 de 9 verdes", "ci": "aguardando", "estado": "executado", "tempo": "14,2s"}}, {"ordem": 6, "horario": "29/12/2026", "agente": "diagnostico", "etapa": "Prontidão", "status": "aguardando", "animacao": "dormir", "destino": "estacao", "fala": "Sem defeito para classificar. Continuo em prontidão, o portão de aprovação é do Marco.", "entrega": null}, {"ordem": 7, "horario": "29/12/2026", "agente": "fiscal", "etapa": "Prova da asserção", "status": "sucesso", "animacao": "apontar", "destino": "estacao", "fala": "Prova feita: total aumentado em $1 falhou e mensagem trocada falhou. A asserção morde de verdade.", "entrega": "nexus"}, {"ordem": 8, "horario": "29/12/2026", "agente": "nexus", "etapa": "Evidências", "status": "trabalhando", "animacao": "digitar", "destino": "estacao", "fala": "Evidências geradas: carrinho, revisão do total, compra concluída e o resumo da rodada 002.", "entrega": "construtor"}, {"ordem": 9, "horario": "29/12/2026", "agente": "construtor", "etapa": "Pull request", "status": "trabalhando", "animacao": "carregar", "destino": "marco", "fala": "Branch tarefa/002-fluxo-de-compra no commit 4fed857 e PR #2 aberto. Entregando ao Marco.", "entrega": "marco", "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/2"}, {"ordem": 10, "horario": "29/12/2026", "agente": "executor", "etapa": "CI", "status": "sucesso", "animacao": "apontar", "destino": "estacao", "fala": "CI verde nas execuções do GitHub Actions desta rodada. Falta só a palavra do Marco.", "entrega": "marco", "metricas": {"cenarios": "9 de 9 verdes", "ci": "verde", "estado": "aguardando aprovação", "tempo": "14,2s"}, "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52625888054"}, {"ordem": 11, "horario": "29/12/2026", "agente": "nexus", "etapa": "Entrega", "status": "aguardando", "animacao": "apontar", "destino": "marco", "fala": "Pacote completo no portão: BDD aprovado, prova da asserção, evidências e CI verde. Decisão é sua, Marco.", "entrega": "marco", "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52625940333"}, {"ordem": 12, "horario": "29/12/2026", "agente": "marco", "etapa": "Aguardando aprovação", "status": "aguardando", "animacao": "acenar", "destino": "estacao", "fala": "Estou no portão revisando o PR #2. Sem a minha aprovação, não tem merge.", "entrega": null, "metricas": {"cenarios": "9 de 9 verdes", "ci": "verde", "estado": "aguardando Marco", "tempo": "14,2s"}}]}};

/* ---------- Partida ---------- */
montarParty();
carregarRodada(el('seletor-rodada').value);
consultarGithub();
requestAnimationFrame(laco);

// Gancho de conferência para teste automatizado do painel.
window.__painel = {
  estado: () => ({
    rodada: rodadaAtual ? rodadaAtual.rodada : null,
    fonte: fonteAtual,
    indice,
    total: rodadaAtual ? rodadaAtual.eventos.length : 0,
    tocando,
    terminou,
    dialogo: el('dialogo-fala').textContent,
    quemFala: el('dialogo-nome').textContent,
    alertaMarco: !el('alerta-marco').hidden,
    resultadoVisivel: !el('cartao-resultado').hidden,
    resultadoTitulo: el('resultado-titulo').textContent,
    githubErro: el('github-erro').hidden ? '' : el('github-erro').textContent,
    githubHora: el('github-hora').textContent,
    cartaoAgente: cartaoAgenteId,
    cartaoFixado,
    cartaoTexto: el('cartao-agente').hidden ? '' : el('cartao-agente').textContent,
    agentes: Object.fromEntries(DEFINICOES.map((d) => [d.id, {
      x: Math.round(agentes[d.id].x), y: Math.round(agentes[d.id].y),
      modo: agentes[d.id].modo, status: agentes[d.id].status,
      ativo: agentes[d.id].ativo, pacote: agentes[d.id].pacote,
      fazendo: agentes[d.id].fazendo, pensando: agentes[d.id].pensando,
      ultimaEntrega: agentes[d.id].ultimaEntrega
    }]))
  })
};
