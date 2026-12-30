// Aba Ao vivo do painel (etapa 3 do plano do painel ao vivo).
//
// Transporte escolhido: REST com Server-Sent Events do Realtime
// Database, via EventSource nativo do navegador. Motivo, simplicidade:
// nenhum SDK via CDN, nenhuma dependência nova na página estática do
// GitHub Pages, reconexão automática do próprio EventSource e leitura
// pública já garantida pelas regras do banco. O SDK oficial daria o
// mesmo resultado com centenas de KB a mais e uma dependência externa
// para manter. Escrita continua impossível daqui: a configuração
// abaixo é pública por desenho e as regras negam escrita sem a claim
// do emissor, provado na etapa 1.
//
// Honestidade do selo: "AO VIVO" só aparece conectado e recebendo.
// Replay continua rotulado replay, na outra aba.
'use strict';

const FIREBASE_PUBLICO = {
  apiKey: 'AIzaSyDdXUibMx0NMCiv-UslhdZFB5M-5Y20160',
  authDomain: 'nexus-piloto-orquestrador.firebaseapp.com',
  databaseURL: 'https://nexus-piloto-orquestrador-default-rtdb.firebaseio.com',
  projectId: 'nexus-piloto-orquestrador',
  storageBucket: 'nexus-piloto-orquestrador.firebasestorage.app',
  messagingSenderId: '173640585538',
  appId: '1:173640585538:web:6fdf5a832df4384b5238db'
};

// Emulador local para teste: só em localhost, nunca por link público.
const paramsAoVivo = new URLSearchParams(location.search);
const ehLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const BASE_AO_VIVO = (ehLocal && paramsAoVivo.get('firebaseDatabaseUrl')) ||
  FIREBASE_PUBLICO.databaseURL;
const NS_AO_VIVO = ehLocal ? paramsAoVivo.get('firebaseNamespace') : null;
const LIMITE_SEM_SINAL_MS = 45000;

const aoVivo = {
  conexao: 'conectando', // conectando | conectado | reconectando | desconectado
  fontes: {},            // EventSource por nome
  assinaturas: {},       // caminho e callback, para reconectar na mão
  timersReconexao: {},
  abertas: new Set(),
  estado: null,          // fotografia atual de piloto/estado
  rodadaId: null,
  ultimoSeq: 0,
  ultimoEventoEm: null,  // ISO do último evento recebido
  descartados: 0,        // eventos repetidos descartados por seq
  lacunas: 0,            // buracos de sequência detectados
  aviso: '',
  jaConectou: false
};

function urlBanco(caminho) {
  const url = BASE_AO_VIVO.replace(/\/$/, '') + '/' + caminho + '.json';
  return NS_AO_VIVO ? url + '?ns=' + encodeURIComponent(NS_AO_VIVO) : url;
}
function horaCurta(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' :
    d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

/* ---------- Indicador de conexão e selo ---------- */
function pintarConexao() {
  const rotulos = {
    conectando: 'Conectando ao canal ao vivo…',
    conectado: 'Conectado ao canal ao vivo',
    reconectando: 'Reconectando ao canal ao vivo…',
    desconectado: 'Desconectado do canal ao vivo'
  };
  el('conexao-estado').textContent = rotulos[aoVivo.conexao];
  el('conexao-estado').className = 'conexao-estado conexao-' + aoVivo.conexao;
  el('selo-ao-vivo').hidden = !modoAoVivo || aoVivo.conexao !== 'conectado';
  el('conexao-ultimo').textContent = aoVivo.ultimoEventoEm
    ? 'Último evento às ' + horaCurta(aoVivo.ultimoEventoEm)
    : 'Nenhum evento recebido ainda nesta abertura';
  el('aviso-ao-vivo').hidden = !aoVivo.aviso;
  el('aviso-ao-vivo').textContent = aoVivo.aviso;
  if (modoAoVivo) el('m-ci').textContent = aoVivo.conexao;
}
function definirConexao(estado) {
  aoVivo.conexao = estado;
  pintarConexao();
}

/* ---------- Aplicar a fotografia de estado na cena ---------- */
const MODO_POR_ESTADO = {
  aguardando: 'idle', trabalhando: 'digitar', pensando: 'pensar',
  entregando: 'carregar', 'esperando-aprovacao': 'acenar',
  sucesso: 'idle', falha: 'pensar', desconectado: 'idle'
};
function semSinal(bruto, agora) {
  if (!['trabalhando', 'pensando', 'entregando'].includes(bruto.estado)) return false;
  const sinal = Date.parse(bruto.atualizadoEm || '');
  return Number.isFinite(sinal) && agora - sinal > LIMITE_SEM_SINAL_MS;
}
function aplicarAgente(id, bruto) {
  const a = agentes[id];
  if (!a || !bruto) return;
  const perdeuSinal = semSinal(bruto, Date.now());
  const estado = perdeuSinal ? 'desconectado' : bruto.estado;
  a.estadoBruto = bruto;
  definirStatus(id, estado);
  a.ativo = ['trabalhando', 'pensando', 'entregando'].includes(estado) ||
    (id === 'marco' && estado === 'esperando-aprovacao');
  a.modo = id === 'diagnostico' && estado === 'aguardando' ? 'dormir'
    : (MODO_POR_ESTADO[estado] || 'idle');
  a.pacote = estado === 'entregando';
  a.alvoX = a.casa[0]; a.alvoY = a.casa[1];
  el('party-' + id).classList.toggle('ativo', a.ativo);
  const fazendo = perdeuSinal
    ? 'Sem sinal desde ' + horaCurta(bruto.atualizadoEm) +
      '. Último fato registrado: ' + bruto.fazendo
    : bruto.fazendo;
  atualizarPensamento(id, fazendo,
    bruto.pensando || (perdeuSinal
      ? 'O emissor parou de mandar sinal. Não vou fingir que ele continua trabalhando.'
      : a.pensando));
  if (bruto.ultimaEntrega) a.ultimaEntrega = bruto.ultimaEntrega;
}
function aplicarEstado(estado) {
  if (!estado || typeof estado !== 'object') return;
  aoVivo.estado = estado;
  const rodada = estado.rodada || null;
  const novaRodada = rodada ? rodada.id : null;
  if (novaRodada !== aoVivo.rodadaId) {
    aoVivo.rodadaId = novaRodada;
    aoVivo.ultimoSeq = rodada && rodada.ultimoSeq ? rodada.ultimoSeq : 0;
    el('feed').textContent = '';
    el('feed-vazio').hidden = false;
    el('feed-vazio').textContent = novaRodada
      ? 'Rodada ao vivo aberta. Eventos novos aparecem aqui quando acontecem.'
      : 'Sem rodada ao vivo agora. A sala está em repouso.';
    assinarEventos();
  } else if (rodada && rodada.ultimoSeq > aoVivo.ultimoSeq && !aoVivo.fontes.eventos) {
    aoVivo.ultimoSeq = rodada.ultimoSeq;
  }
  for (const def of DEFINICOES) {
    aplicarAgente(def.id, estado.agentes && estado.agentes[def.id]);
  }
  const emAndamento = rodada && ['em-andamento', 'aguardando-aprovacao'].includes(rodada.situacao);
  el('titulo-rodada').textContent = rodada
    ? 'Rodada ' + rodada.id + ': ' + rodada.titulo
    : 'Sala em repouso, sem rodada ao vivo agora';
  el('fonte-dados').textContent = 'Ao vivo: Firebase Realtime Database, evento por evento';
  el('fonte-dados').className = 'fonte fonte-vivo';
  el('alerta-marco').hidden = !(rodada && rodada.situacao === 'aguardando-aprovacao');
  // Métricas do topo viram a fotografia ao vivo, sem número inventado.
  const rotulos = document.querySelectorAll('.metrica span');
  ['Rodada', 'Último seq', 'Conexão', 'Situação'].forEach((r, i) => {
    if (rotulos[i]) rotulos[i].textContent = r;
  });
  el('m-cenarios').textContent = rodada ? rodada.id : 'nenhuma';
  el('m-tempo').textContent = rodada ? String(aoVivo.ultimoSeq) : '-';
  el('m-estado').textContent = rodada ? rodada.situacao : 'em repouso';
  pintarConexao();

  // Cartão da última rodada encerrada, com link do relatório.
  const cartao = el('cartao-resultado');
  if (rodada && ['concluida', 'falhou'].includes(rodada.situacao)) {
    cartao.hidden = false;
    cartao.classList.toggle('pendente', rodada.situacao === 'falhou');
    el('resultado-titulo').textContent = rodada.situacao === 'concluida'
      ? 'Última rodada concluída: ' + rodada.id
      : 'Última rodada falhou: ' + rodada.id;
    el('resultado-detalhe').textContent = rodada.titulo +
      '. O relatório de evidência guarda o resultado medido.';
    el('resultado-lista').textContent = '';
    el('resultado-relatorio').href = '../relatorios/rodada-' + rodada.id + '.md';
    el('resultado-link').hidden = true;
  } else {
    cartao.hidden = true;
  }

  if (!rodada) {
    falar(agentes.nexus,
      'Sem rodada ao vivo agora. A party está em repouso e acorda no primeiro evento real. ' +
      'Para rever as rodadas passadas, abra a aba Replay.', '');
  } else if (!emAndamento) {
    falar(agentes.nexus,
      'Rodada ' + rodada.id + ' ' + rodada.situacao + '. ' +
      'O cartão abaixo leva ao relatório de evidência.', '');
  }
}

/* ---------- Eventos: animar só o que é novo, uma vez ---------- */
function adicionarFeedAoVivo(ev) {
  el('feed-vazio').hidden = true;
  const agente = agentes[ev.agente];
  const li = document.createElement('li');
  li.style.borderLeftColor = agente ? agente.cor : '#2b3a7d';
  li.dataset.seq = ev.seq;
  const quando = document.createElement('span');
  quando.className = 'quando';
  quando.textContent = horaCurta(ev.ocorridoEm) + ' ';
  const quem = document.createElement('span');
  quem.className = 'quem';
  quem.textContent = (agente ? agente.nome : ev.agente) + ' ';
  const etapa = document.createElement('span');
  etapa.className = 'etapa';
  etapa.textContent = ev.etapa + ' · seq ' + ev.seq;
  const fala = document.createElement('div');
  fala.textContent = ev.fazendo;
  li.append(quando, quem, etapa, fala);
  if (ev.link && ev.link.startsWith('https://')) {
    const a = document.createElement('a');
    a.href = ev.link; a.target = '_blank'; a.rel = 'noopener';
    a.textContent = 'Abrir a prova';
    li.appendChild(a);
  }
  const feed = el('feed');
  feed.appendChild(li);
  feed.scrollTop = feed.scrollHeight;
}
async function relerEstado(motivo) {
  try {
    const r = await fetch(urlBanco('piloto/estado'), { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const estado = await r.json();
    if (estado && estado.rodada) {
      aoVivo.ultimoSeq = Math.max(aoVivo.ultimoSeq, estado.rodada.ultimoSeq || 0);
    }
    aplicarEstado(estado);
    if (motivo) aoVivo.aviso = motivo;
  } catch (e) {
    aoVivo.aviso = 'Não consegui reler o estado agora. A cena mostra o último fato recebido, sem inventar o resto.';
  }
  pintarConexao();
}
function processarEvento(ev) {
  if (!ev || ev.rodadaId !== aoVivo.rodadaId || !agentes[ev.agente]) return;
  if (ev.seq <= aoVivo.ultimoSeq) { aoVivo.descartados++; return; }
  if (ev.seq > aoVivo.ultimoSeq + 1) {
    // Buraco na sequência: não anima por cima da falta. Relê a
    // fotografia e avisa, em vez de fingir continuidade.
    aoVivo.lacunas++;
    relerEstado('Buraco de sequência detectado, do seq ' + aoVivo.ultimoSeq +
      ' para o ' + ev.seq + '. Reli o estado em vez de animar por cima da falta.');
    return;
  }
  aoVivo.ultimoSeq = ev.seq;
  aoVivo.ultimoEventoEm = ev.ocorridoEm;
  aoVivo.aviso = '';
  aplicarAgente(ev.agente, {
    estado: ev.estado, fazendo: ev.fazendo, pensando: ev.pensando,
    atualizadoEm: ev.ocorridoEm,
    ultimaEntrega: ev.entregaPara
      ? 'Entregou para ' + (agentes[ev.entregaPara] || {}).nome + ' em ' + ev.etapa + '.'
      : agentes[ev.agente].ultimaEntrega
  });
  falar(agentes[ev.agente], ev.fazendo,
    horaCurta(ev.ocorridoEm) + ' · ' + ev.etapa);
  adicionarFeedAoVivo(ev);
  el('m-tempo').textContent = String(ev.seq);
  gerarEfeito('clique', agentes[ev.agente].console[0],
    agentes[ev.agente].console[1], agentes[ev.agente].cor);
  if (ev.entregaPara && agentes[ev.entregaPara]) {
    const receptor = agentes[ev.entregaPara];
    receptor.pulso = 1;
    gerarEfeito('pacote', agentes[ev.agente].x, agentes[ev.agente].y - 34,
      agentes[ev.agente].cor, [receptor.x, receptor.y - 34]);
  }
  if (ev.estado === 'sucesso') {
    gerarEfeito('confete', agentes[ev.agente].x, agentes[ev.agente].y - 52,
      agentes[ev.agente].cor);
  }
  if (ev.tipo === 'aprovacao.solicitada' || ev.estado === 'esperando-aprovacao') {
    el('alerta-marco').hidden = false;
    agentes.marco.modo = 'acenar';
  }
  pintarConexao();
}
function extrairEventos(carga) {
  // SSE do Realtime Database: put traz a subárvore, patch traz o delta.
  const eventos = [];
  if (!carga || carga.data == null) return eventos;
  if (carga.path && carga.path !== '/') {
    if (carga.data && typeof carga.data === 'object' && carga.data.seq) {
      eventos.push(carga.data);
    }
    return eventos;
  }
  for (const valor of Object.values(carga.data)) {
    if (valor && typeof valor === 'object' && valor.seq) eventos.push(valor);
  }
  return eventos.sort((a, b) => a.seq - b.seq);
}
function definirCaminho(raiz, caminho, valor) {
  const partes = caminho.split('/').filter(Boolean);
  let alvo = raiz;
  for (const parte of partes.slice(0, -1)) {
    if (!alvo[parte] || typeof alvo[parte] !== 'object') alvo[parte] = {};
    alvo = alvo[parte];
  }
  const ultima = partes[partes.length - 1];
  if (valor === null) delete alvo[ultima];
  else alvo[ultima] = valor;
}
function aplicarDeltaEstado(carga, tipo) {
  if (!carga) return;
  // put na raiz é a fotografia inteira. patch na raiz é delta com
  // chaves que podem ser caminhos, por exemplo "rodada/ultimoSeq":
  // tratar delta como fotografia apagaria a rodada da tela.
  if (tipo === 'put' && (!carga.path || carga.path === '/')) {
    aplicarEstado(carga.data);
    return;
  }
  if (!aoVivo.estado) { relerEstado(''); return; }
  if (!carga.path || carga.path === '/') {
    for (const [chave, valor] of Object.entries(carga.data || {})) {
      definirCaminho(aoVivo.estado, chave, valor);
    }
  } else {
    definirCaminho(aoVivo.estado, carga.path, carga.data);
  }
  aplicarEstado(aoVivo.estado);
}

/* ---------- Assinaturas SSE com reconexão honesta ---------- */
function assinar(nome, caminho, aoReceber) {
  aoVivo.assinaturas[nome] = { caminho, aoReceber };
  fecharFonte(nome);
  const fonte = new EventSource(urlBanco(caminho));
  aoVivo.fontes[nome] = fonte;
  fonte.addEventListener('open', () => {
    const eraReconexao = aoVivo.jaConectou && aoVivo.conexao !== 'conectado';
    aoVivo.abertas.add(nome);
    aoVivo.jaConectou = true;
    definirConexao('conectado');
    if (eraReconexao && nome === 'estado') {
      // Voltou: relê a fotografia antes de confiar no delta.
      relerEstado('Conexão restabelecida. Reli o estado atual antes de continuar.');
    }
  });
  fonte.addEventListener('error', () => {
    aoVivo.abertas.delete(nome);
    if (!modoAoVivo) return;
    definirConexao(navigator.onLine ? 'reconectando' : 'desconectado');
    // O retry nativo do EventSource pode levar dezenas de segundos.
    // Reconecta na mão em 3s: indicador honesto e volta rápida.
    clearTimeout(aoVivo.timersReconexao[nome]);
    aoVivo.timersReconexao[nome] = setTimeout(() => {
      const assinatura = aoVivo.assinaturas[nome];
      if (modoAoVivo && assinatura && aoVivo.fontes[nome] === fonte) {
        assinar(nome, assinatura.caminho, assinatura.aoReceber);
      }
    }, 3000);
  });
  for (const tipo of ['put', 'patch']) {
    fonte.addEventListener(tipo, (mensagem) => {
      try { aoReceber(JSON.parse(mensagem.data), tipo); } catch { /* delta ilegível não vira fato */ }
    });
  }
}
function fecharFonte(nome) {
  clearTimeout(aoVivo.timersReconexao[nome]);
  if (aoVivo.fontes[nome]) { aoVivo.fontes[nome].close(); delete aoVivo.fontes[nome]; }
  aoVivo.abertas.delete(nome);
}
function assinarEventos() {
  if (!modoAoVivo) return;
  if (!aoVivo.rodadaId) { fecharFonte('eventos'); return; }
  assinar('eventos', 'piloto/eventos/' + aoVivo.rodadaId, (carga) => {
    for (const ev of extrairEventos(carga)) processarEvento(ev);
  });
}
async function ultimoEventoDaRodada(rodadaId) {
  const separador = NS_AO_VIVO ? '&' : '?';
  const url = urlBanco('piloto/eventos/' + rodadaId) + separador +
    'orderBy=' + encodeURIComponent('"$key"') + '&limitToLast=1';
  const r = await fetch(url, { cache: 'no-store' });
  if (!r.ok) return null;
  const dados = await r.json();
  if (!dados) return null;
  return Object.values(dados)[0] || null;
}
async function entrarAoVivo() {
  modoAoVivo = true;
  pararReplay();
  el('aba-ao-vivo').setAttribute('aria-selected', 'true');
  el('aba-replay').setAttribute('aria-selected', 'false');
  el('barra-ao-vivo').hidden = false;
  el('controles-replay').hidden = true;
  el('linha-tempo').hidden = true;
  el('tempos-replay').hidden = true;
  el('feed-titulo').textContent = 'Feed ao vivo';
  el('feed-fonte').textContent = 'Ao vivo: eventos do Firebase';
  el('feed-fonte').className = 'fonte fonte-vivo';
  definirConexao(aoVivo.jaConectou ? 'reconectando' : 'conectando');
  // Abrir no meio da rodada: fotografia primeiro, assinatura depois.
  // Nada de replay do começo fingindo ser presente.
  await relerEstado('');
  if (aoVivo.rodadaId) {
    const ultimo = await ultimoEventoDaRodada(aoVivo.rodadaId).catch(() => null);
    if (ultimo && ultimo.seq === aoVivo.ultimoSeq) {
      aoVivo.ultimoEventoEm = ultimo.ocorridoEm;
      adicionarFeedAoVivo(ultimo);
      falar(agentes[ultimo.agente] || agentes.nexus, ultimo.fazendo,
        horaCurta(ultimo.ocorridoEm) + ' · ' + ultimo.etapa + ' · último fato registrado');
    }
  }
  assinar('estado', 'piloto/estado', aplicarDeltaEstado);
  assinarEventos();
  pintarConexao();
}
function sairAoVivo() {
  modoAoVivo = false;
  fecharFonte('estado');
  fecharFonte('eventos');
  el('aba-ao-vivo').setAttribute('aria-selected', 'false');
  el('aba-replay').setAttribute('aria-selected', 'true');
  el('barra-ao-vivo').hidden = true;
  pintarConexao();
  el('controles-replay').hidden = false;
  el('linha-tempo').hidden = false;
  el('tempos-replay').hidden = false;
  el('feed-titulo').textContent = 'Feed da rodada';
  el('feed-fonte').textContent = 'Replay: eventos/rodada-NNN.json';
  el('feed-fonte').className = 'fonte fonte-replay';
  el('fonte-dados').className = 'fonte fonte-replay';
  const rotulos = document.querySelectorAll('.metrica span');
  ['Cenários', 'Tempo', 'CI', 'Estado'].forEach((r, i) => {
    if (rotulos[i]) rotulos[i].textContent = r;
  });
  if (rodadaAtual) {
    el('fonte-dados').textContent = fonteAtual === 'arquivo'
      ? 'Replay: arquivo eventos/rodada-' + rodadaAtual.rodada + '.json'
      : 'Replay: cópia embutida de reserva, o arquivo de eventos não carregou';
    el('titulo-rodada').textContent = 'Rodada ' + rodadaAtual.rodada + ': ' +
      rodadaAtual.titulo + ' (' + rodadaAtual.data.split('-').reverse().join('/') + ')';
    reiniciar();
  }
}
el('aba-ao-vivo').addEventListener('click', () => { if (!modoAoVivo) entrarAoVivo(); });
el('aba-replay').addEventListener('click', () => { if (modoAoVivo) sairAoVivo(); });
window.addEventListener('offline', () => { if (modoAoVivo) definirConexao('desconectado'); });
window.addEventListener('online', () => {
  if (modoAoVivo && aoVivo.conexao === 'desconectado') definirConexao('reconectando');
});

// Vigia do sinal: agente trabalhando sem heartbeat há mais de 45s
// vira desconectado com horário, nunca continua fingindo trabalho.
setInterval(() => {
  if (!modoAoVivo || !aoVivo.estado || !aoVivo.estado.agentes) return;
  for (const def of DEFINICOES) {
    const bruto = aoVivo.estado.agentes[def.id];
    if (bruto && semSinal(bruto, Date.now()) && agentes[def.id].status !== 'desconectado') {
      aplicarAgente(def.id, bruto);
    }
  }
}, 1000);

// Gancho de conferência para teste automatizado, somando ao do replay.
const estadoReplayOriginal = window.__painel.estado;
window.__painel.estado = () => ({
  ...estadoReplayOriginal(),
  modo: modoAoVivo ? 'ao-vivo' : 'replay',
  conexao: aoVivo.conexao,
  seloAoVivo: !el('selo-ao-vivo').hidden,
  rodadaAoVivo: aoVivo.rodadaId,
  ultimoSeq: aoVivo.ultimoSeq,
  descartados: aoVivo.descartados,
  lacunas: aoVivo.lacunas,
  avisoAoVivo: aoVivo.aviso,
  feedSeqs: [...el('feed').children].map((li) => li.dataset.seq || null)
});

entrarAoVivo();
