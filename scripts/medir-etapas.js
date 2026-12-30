// Mede o tempo por etapa a partir dos eventos reais da rodada.
// Uso: node scripts/medir-etapas.js eventos/rodada-002.json [--markdown]
// Regra honesta: duracao so nasce de horario registrado.
// - Evento com inicio e fim em ISO: duracao exata da etapa.
// - Dois eventos seguidos com horario HH:MM: intervalo entre eles,
//   rotulado como intervalo, nao como duracao pura da etapa.
// - Sem horario: "nao registrado", nunca estimado.
'use strict';
const fs = require('fs');

function minutosDoDia(horario) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(horario || '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}
function formatar(segundos) {
  if (segundos == null) return 'não registrado';
  if (segundos < 60) return segundos + 's';
  const min = Math.floor(segundos / 60), seg = segundos % 60;
  if (min < 60) return seg ? min + 'min ' + seg + 's' : min + 'min';
  const h = Math.floor(min / 60);
  return h + 'h ' + (min % 60) + 'min';
}
function medir(rodada) {
  const eventos = rodada.eventos || [];
  return eventos.map((ev, i) => {
    let segundos = null, fonte = 'sem horário registrado no evento';
    if (ev.inicio && ev.fim) {
      const d = (Date.parse(ev.fim) - Date.parse(ev.inicio)) / 1000;
      if (Number.isFinite(d) && d >= 0) { segundos = Math.round(d); fonte = 'inicio e fim registrados no evento'; }
    } else if (typeof ev.duracaoSegundos === 'number') {
      segundos = ev.duracaoSegundos; fonte = 'duracaoSegundos registrado no evento';
    } else {
      const atual = minutosDoDia(ev.horario);
      let j = i - 1;
      while (j >= 0 && minutosDoDia(eventos[j].horario) == null) j--;
      const anterior = j >= 0 ? minutosDoDia(eventos[j].horario) : null;
      if (atual != null && anterior != null && atual >= anterior) {
        segundos = (atual - anterior) * 60;
        fonte = 'segmento medido desde ' + eventos[j].etapa + ' (' +
          eventos[j].horario + ') até esta etapa' +
          (j < i - 1 ? ', incluindo as etapas intermediárias sem horário próprio' : '');
      } else if (atual != null) {
        fonte = 'horário registrado, sem evento anterior com horário para medir intervalo';
      }
    }
    return { ordem: ev.ordem, etapa: ev.etapa, agente: ev.agente,
      horario: ev.horario || 'não registrado', segundos,
      duracao: formatar(segundos), fonte };
  });
}
if (require.main === module) {
  const arquivo = process.argv[2];
  if (!arquivo) { console.error('Uso: node scripts/medir-etapas.js eventos/rodada-NNN.json [--markdown]'); process.exit(1); }
  const rodada = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
  const linhas = medir(rodada);
  if (process.argv.includes('--markdown')) {
    console.log('| Etapa | Agente | Horário | Tempo | Fonte da medida |');
    console.log('|---|---|---|---|---|');
    for (const l of linhas) {
      console.log('| ' + l.etapa + ' | ' + l.agente + ' | ' + l.horario +
        ' | ' + l.duracao + ' | ' + l.fonte + ' |');
    }
  } else {
    for (const l of linhas) {
      console.log(l.ordem + '. ' + l.etapa + ' (' + l.agente + ', ' + l.horario +
        '): ' + l.duracao + ' [' + l.fonte + ']');
    }
  }
}
module.exports = { medir, formatar };
