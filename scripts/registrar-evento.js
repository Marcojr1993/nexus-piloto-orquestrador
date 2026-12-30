// Registra um evento da rodada com horario real automatico, para as
// proximas rodadas nascerem com tempo por etapa mensuravel.
// Uso:
//   node scripts/registrar-evento.js --rodada 003 --agente executor \
//     --etapa Execução --status sucesso --animacao digitar \
//     --fala "Suíte verde." --entrega fiscal [--inicio 2026-12-30T19:15:00-03:00]
// O fim e o instante da chamada. Com --inicio, grava tambem
// duracaoSegundos medido. Sem --inicio, nenhum numero e inventado.
'use strict';
const fs = require('fs');
const path = require('path');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
}
for (const obrigatorio of ['rodada', 'agente', 'etapa', 'fala']) {
  if (!args[obrigatorio]) {
    console.error('Falta --' + obrigatorio + '. Veja o uso no topo do arquivo.');
    process.exit(1);
  }
}
const arquivo = path.join(__dirname, '..', 'eventos', 'rodada-' + args.rodada + '.json');
let rodada;
if (fs.existsSync(arquivo)) {
  rodada = JSON.parse(fs.readFileSync(arquivo, 'utf8'));
} else {
  rodada = { rodada: args.rodada, titulo: args.titulo || 'Rodada ' + args.rodada,
    tarefa: args.tarefa || 'não registrada',
    data: new Date().toISOString().slice(0, 10),
    resultado: { estado: 'Em andamento', cenarios: 'não registrado',
      tempo: 'não registrado', ci: 'não registrado',
      detalhe: 'não registrado', link: null },
    agentes: [], eventos: [] };
}
const agora = new Date();
const evento = {
  ordem: rodada.eventos.length + 1,
  horario: agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', hour12: false }),
  agente: args.agente,
  etapa: args.etapa,
  status: args.status || 'trabalhando',
  animacao: args.animacao || 'digitar',
  destino: args.destino || 'estacao',
  fala: args.fala,
  entrega: args.entrega || null,
  fim: agora.toISOString()
};
if (args.inicio) {
  evento.inicio = new Date(args.inicio).toISOString();
  evento.duracaoSegundos = Math.max(0, Math.round((agora - Date.parse(evento.inicio)) / 1000));
}
if (args.link) evento.link = args.link;
rodada.eventos.push(evento);
fs.writeFileSync(arquivo, JSON.stringify(rodada, null, 2) + '\n');
console.log('Evento ' + evento.ordem + ' registrado em ' + arquivo +
  ' às ' + evento.horario +
  (evento.duracaoSegundos != null ? ', duração medida de ' + evento.duracaoSegundos + 's.' : ', sem duração inventada.'));
