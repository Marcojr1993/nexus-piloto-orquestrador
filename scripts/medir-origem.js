// Mede a origem do que a esteira criou: IA contra humano.
//
// A marca de origem e obrigatoria em toda escrita nova (ver
// scripts/escrita.js). Nas rodadas antigas, a origem so entra onde
// e fato registrado: o campo agente de cada evento e registro, e
// agente marco e humano, os demais sao IA. Artefato sem autoria
// registrada aparece como "não registrado" e fica fora da
// proporcao, nunca vira numero inventado.
//
// Uso: node scripts/medir-origem.js eventos/rodada-001.json [--markdown]
'use strict';
const fs = require('fs');

function naturezaDoEvento(ev) {
  if (ev.origem && ev.origem.natureza) return ev.origem.natureza;
  if (ev.agente === 'marco') return 'humano';
  if (ev.agente) return 'ia';
  return null;
}

function proporcao(parte, total) {
  if (!total) return 'não registrado';
  return (Math.round((parte / total) * 1000) / 10)
    .toFixed(1).replace('.', ',') + '%';
}

function medirOrigem(rodada) {
  const eventos = rodada.eventos || [];
  const contagem = { total: eventos.length, ia: 0, humano: 0, maquina: 0,
    naoRegistrado: 0 };
  const porEtapa = eventos.map((ev) => {
    const natureza = naturezaDoEvento(ev);
    if (natureza === 'ia') contagem.ia++;
    else if (natureza === 'humano') contagem.humano++;
    else if (natureza === 'maquina') contagem.maquina++;
    else contagem.naoRegistrado++;
    return { ordem: ev.ordem, etapa: ev.etapa, agente: ev.agente,
      natureza: natureza || 'não registrado' };
  });
  const comOrigem = contagem.ia + contagem.humano + contagem.maquina;
  contagem.iaPct = proporcao(contagem.ia, comOrigem);
  contagem.humanoPct = proporcao(contagem.humano, comOrigem);
  contagem.maquinaPct = proporcao(contagem.maquina, comOrigem);

  const artefatos = (rodada.artefatos || []).map((a) => ({
    tipo: a.tipo, nome: a.nome,
    origem: a.origem && a.origem.autor
      ? a.origem.autor + ' (' + a.origem.natureza + ')'
      : 'não registrado',
    natureza: a.origem ? a.origem.natureza : null,
    fonte: a.fonte || 'não registrado',
  }));
  const artefatosResumo = { total: artefatos.length, ia: 0, humano: 0, maquina: 0,
    naoRegistrado: 0 };
  for (const a of artefatos) {
    if (a.natureza === 'ia') artefatosResumo.ia++;
    else if (a.natureza === 'humano') artefatosResumo.humano++;
    else if (a.natureza === 'maquina') artefatosResumo.maquina++;
    else artefatosResumo.naoRegistrado++;
  }
  return { eventos: contagem, porEtapa, artefatos, artefatosResumo };
}

function markdown(rodada, m) {
  const linhas = [];
  linhas.push('Eventos da rodada: ' + m.eventos.total + ' no total, ' +
    m.eventos.ia + ' de IA (' + m.eventos.iaPct + '), ' +
    m.eventos.humano + ' do humano (' + m.eventos.humanoPct + ') e ' +
    m.eventos.maquina + ' de máquina (' + m.eventos.maquinaPct + ')' +
    (m.eventos.naoRegistrado
      ? ', ' + m.eventos.naoRegistrado + ' sem origem registrada' : '') +
    '. Fonte: campo agente de cada evento em `eventos/rodada-' +
    rodada.rodada + '.json`.');
  linhas.push('');
  linhas.push('| Artefato | Origem | Fonte do registro |');
  linhas.push('|---|---|---|');
  for (const a of m.artefatos) {
    linhas.push('| ' + a.nome + ' | ' + a.origem + ' | ' + a.fonte + ' |');
  }
  linhas.push('');
  linhas.push('Artefatos: ' + m.artefatosResumo.total + ' no total, ' +
    m.artefatosResumo.ia + ' de IA, ' + m.artefatosResumo.humano +
    ' do humano, ' + m.artefatosResumo.maquina + ' de máquina e ' +
    m.artefatosResumo.naoRegistrado +
    ' sem autoria registrada, fora da proporção.');
  return linhas.join('\n');
}

if (require.main === module) {
  const arquivo = process.argv[2];
  if (!arquivo) {
    console.error('Uso: node scripts/medir-origem.js eventos/rodada-NNN.json [--markdown]');
    process.exit(1);
  }
  const rodada = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const m = medirOrigem(rodada);
  if (process.argv.includes('--markdown')) {
    console.log(markdown(rodada, m));
  } else {
    console.log('Rodada ' + rodada.rodada + ': eventos ' +
      m.eventos.ia + ' IA (' + m.eventos.iaPct + '), ' +
      m.eventos.humano + ' humano (' + m.eventos.humanoPct + '), ' +
      m.eventos.maquina + ' máquina (' + m.eventos.maquinaPct + '), ' +
      m.eventos.naoRegistrado + ' não registrado; artefatos ' +
      m.artefatosResumo.ia + ' IA, ' + m.artefatosResumo.humano +
      ' humano, ' + m.artefatosResumo.naoRegistrado + ' não registrado.');
  }
}

module.exports = { medirOrigem, markdown };
