// Esquema fechado do evento ao vivo (etapa 2 do plano do painel).
// Validacao acontece ANTES de qualquer publicacao: campo fora do
// esquema, agente desconhecido, tipo invalido, texto acima do limite,
// link nao https e qualquer cheiro de segredo sao rejeitados aqui,
// com erro claro. As regras do banco repetem a validacao do outro
// lado; esta e a primeira porteira, nao a unica.
'use strict';

const AGENTES = ['nexus', 'leitor', 'construtor', 'revisor', 'executor',
  'fiscal', 'diagnostico', 'marco'];
const EMISSORES = ['nexus', 'executor-claude-code', 'ci-github', 'marco', 'maquina'];
const ESTADOS = ['aguardando', 'trabalhando', 'pensando', 'entregando',
  'esperando-aprovacao', 'sucesso', 'falha', 'desconectado'];
const TIPOS = ['rodada.iniciada', 'rodada.concluida', 'rodada.falhou',
  'etapa.iniciada', 'etapa.concluida', 'etapa.falhou',
  'agente.pensando', 'agente.entregou',
  'aprovacao.solicitada', 'aprovacao.concedida', 'aprovacao.recusada',
  'ci.iniciado', 'ci.concluido', 'heartbeat'];
const CAMPOS = ['versao', 'rodadaId', 'seq', 'tipo', 'agente', 'etapa',
  'estado', 'fazendo', 'pensando', 'entregaPara', 'resultado', 'link',
  'emissor', 'ocorridoEm'];
const CAMPOS_RESULTADO = ['cenarios', 'tempoSegundos', 'ci'];

// Padroes de segredo que nunca podem ir para o canal publico. Se nao
// pode ir para o README publico do repositorio, nao vai para o evento.
const PADROES_SEGREDO = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bBearer\s+[A-Za-z0-9._-]{16,}/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bsk-[A-Za-z0-9]{20,}/,
  /\b(senha|password|token|secret|chave|credential|api[_-]?key)\s*[:=]\s*\S+/i,
];

function erro(mensagem) {
  const e = new Error('Evento rejeitado: ' + mensagem);
  e.codigo = 'EVENTO_INVALIDO';
  return e;
}

function texto(valor, campo, max) {
  if (typeof valor !== 'string' || valor.length < 1 || valor.length > max) {
    throw erro(campo + ' precisa ser texto de 1 a ' + max + ' caracteres.');
  }
  for (const padrao of PADROES_SEGREDO) {
    if (padrao.test(valor)) {
      throw erro(campo + ' contem padrao de segredo. Segredo nunca vai para o canal publico.');
    }
  }
  return valor;
}

// Recebe o evento montado (com versao, seq e ocorridoEm ja atribuidos
// pelo emissor) e devolve uma copia limpa, so com campos do esquema.
// Campo opcional ausente ou null sai do objeto: no Realtime Database
// null apaga o campo, ausente significa nulo.
function validarEvento(bruto) {
  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
    throw erro('evento precisa ser um objeto.');
  }
  for (const campo of Object.keys(bruto)) {
    if (!CAMPOS.includes(campo)) {
      throw erro('campo fora do esquema: "' + campo + '".');
    }
  }
  const ev = {};
  if (bruto.versao !== 1) throw erro('versao precisa ser 1.');
  ev.versao = 1;
  if (!/^[0-9]{3}$/.test(bruto.rodadaId || '')) {
    throw erro('rodadaId precisa ter 3 digitos, por exemplo "003".');
  }
  ev.rodadaId = bruto.rodadaId;
  if (!Number.isInteger(bruto.seq) || bruto.seq < 1) {
    throw erro('seq precisa ser inteiro a partir de 1.');
  }
  ev.seq = bruto.seq;
  if (!TIPOS.includes(bruto.tipo)) {
    throw erro('tipo invalido: "' + bruto.tipo + '". Tipos: ' + TIPOS.join(', ') + '.');
  }
  ev.tipo = bruto.tipo;
  if (!AGENTES.includes(bruto.agente)) {
    throw erro('agente desconhecido: "' + bruto.agente + '". Agentes: ' + AGENTES.join(', ') + '.');
  }
  ev.agente = bruto.agente;
  ev.etapa = texto(bruto.etapa, 'etapa', 60);
  if (!ESTADOS.includes(bruto.estado)) {
    throw erro('estado invalido: "' + bruto.estado + '". Estados: ' + ESTADOS.join(', ') + '.');
  }
  ev.estado = bruto.estado;
  ev.fazendo = texto(bruto.fazendo, 'fazendo', 280);
  if (bruto.pensando != null) ev.pensando = texto(bruto.pensando, 'pensando', 280);
  if (bruto.entregaPara != null) {
    if (!AGENTES.includes(bruto.entregaPara)) {
      throw erro('entregaPara desconhecido: "' + bruto.entregaPara + '".');
    }
    ev.entregaPara = bruto.entregaPara;
  }
  if (bruto.resultado != null) {
    const r = bruto.resultado;
    if (typeof r !== 'object' || Array.isArray(r)) {
      throw erro('resultado precisa ser um objeto pequeno e fechado.');
    }
    for (const campo of Object.keys(r)) {
      if (!CAMPOS_RESULTADO.includes(campo)) {
        throw erro('campo fora do esquema em resultado: "' + campo + '".');
      }
    }
    const limpo = {};
    if (r.cenarios != null) limpo.cenarios = texto(r.cenarios, 'resultado.cenarios', 40);
    if (r.tempoSegundos != null) {
      if (typeof r.tempoSegundos !== 'number' || !(r.tempoSegundos >= 0)) {
        throw erro('resultado.tempoSegundos precisa ser numero a partir de 0, medido de verdade.');
      }
      limpo.tempoSegundos = r.tempoSegundos;
    }
    if (r.ci != null) {
      if (!['verde', 'vermelho', 'rodando'].includes(r.ci)) {
        throw erro('resultado.ci precisa ser verde, vermelho ou rodando.');
      }
      limpo.ci = r.ci;
    }
    if (Object.keys(limpo).length === 0) {
      throw erro('resultado vazio nao entra: numero so nasce de execucao real.');
    }
    ev.resultado = limpo;
  }
  if (bruto.link != null) {
    const link = texto(bruto.link, 'link', 500);
    if (!link.startsWith('https://')) {
      throw erro('link precisa ser https publico, nunca interno nem assinado.');
    }
    ev.link = link;
  }
  if (!EMISSORES.includes(bruto.emissor)) {
    throw erro('emissor invalido: "' + bruto.emissor + '". Emissores: ' + EMISSORES.join(', ') + '.');
  }
  ev.emissor = bruto.emissor;
  const quando = texto(bruto.ocorridoEm, 'ocorridoEm', 40);
  if (quando.length < 20 || Number.isNaN(Date.parse(quando))) {
    throw erro('ocorridoEm precisa ser horario real em ISO 8601 com fuso.');
  }
  ev.ocorridoEm = quando;
  return ev;
}

module.exports = { validarEvento, AGENTES, EMISSORES, ESTADOS, TIPOS };
