// Registra um evento da rodada com horario real automatico e, com a
// etapa 2 do painel ao vivo, publica o mesmo evento no Firebase:
// estado do agente atualizado e evento append-only, na mesma chamada.
// O arquivo JSON continua sendo a trilha oficial; o canal e o espelho.
//
// Uso:
//   node scripts/registrar-evento.js --rodada 003 --agente executor \
//     --etapa Execução --tipo etapa.iniciada --estado trabalhando \
//     --fazendo "Rodando a suíte." --pensando "Total confere centavo a centavo." \
//     --emissor nexus [--entrega fiscal] [--link https://...] \
//     [--inicio 2026-12-30T19:15:00-03:00] [--titulo-rodada "..."] \
//     [--sem-firebase] [--manter-vivo 60]
//
// Compatibilidade: --status vira --estado e --fala vira --fazendo,
// como nas rodadas 001 e 002. Sem --tipo, assume etapa.iniciada.
// --sem-firebase grava so o arquivo, de forma explicita, para rodar
// offline. Sem ele, faltando credencial o comando avisa e sai com
// erro depois de gravar o arquivo: divergencia reportada, nao escondida.
// --manter-vivo SEGUNDOS mantem o emissor vivo com heartbeat e
// onDisconnect armados, para prova e demonstracao.
//
// Credencial fora do repositorio, em variavel de ambiente:
// FIREBASE_SERVICE_ACCOUNT_JSON ou GOOGLE_APPLICATION_CREDENTIALS,
// mais FIREBASE_API_KEY. Veja firebase/README.md, etapa 2.
'use strict';
const { Emissor, TransporteFirebase } = require('./emissor');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const nome = process.argv[i].replace(/^--/, '');
  if (nome === 'sem-firebase') { args[nome] = true; continue; }
  args[nome] = process.argv[++i];
}
for (const obrigatorio of ['rodada', 'agente', 'etapa']) {
  if (!args[obrigatorio]) {
    console.error('Falta --' + obrigatorio + '. Veja o uso no topo do arquivo.');
    process.exit(1);
  }
}
const fazendo = args.fazendo || args.fala;
if (!fazendo) {
  console.error('Falta --fazendo (ou --fala). Veja o uso no topo do arquivo.');
  process.exit(1);
}

(async () => {
  let transporte = null;
  if (!args['sem-firebase']) {
    transporte = await new TransporteFirebase().conectar();
  }
  const emissor = new Emissor({
    transporte,
    tituloRodada: args['titulo-rodada'],
    tarefa: args.tarefa,
  });
  const resultado = await emissor.emitir({
    rodadaId: args.rodada,
    tipo: args.tipo || 'etapa.iniciada',
    agente: args.agente,
    etapa: args.etapa,
    estado: args.estado || args.status || 'trabalhando',
    fazendo,
    pensando: args.pensando,
    entregaPara: args.entrega,
    link: args.link,
    emissor: args.emissor || 'nexus',
    animacao: args.animacao,
    destino: args.destino,
    inicio: args.inicio,
  });
  const { evento, registro, publicado, erroPublicacao } = resultado;
  console.log('Evento ' + evento.seq + ' registrado no arquivo da rodada ' +
    evento.rodadaId + ' às ' + registro.horario +
    (registro.duracaoSegundos != null
      ? ', duração medida de ' + registro.duracaoSegundos + 's.'
      : ', sem duração inventada.'));
  if (args['sem-firebase']) {
    console.log('Publicação desligada com --sem-firebase: só o arquivo foi gravado.');
  } else if (publicado) {
    console.log('Publicado no canal ao vivo: estado de ' + evento.agente +
      ' atualizado e evento ev-' + String(evento.seq).padStart(4, '0') + ' na trilha.');
  } else {
    console.error('Arquivo gravado, mas a publicação no canal falhou: ' +
      (erroPublicacao && erroPublicacao.message) +
      ' A trilha oficial está no arquivo; o canal ficou para trás e isso precisa ser reconciliado.');
    await emissor.fechar();
    process.exit(2);
  }
  const manterVivo = Number(args['manter-vivo'] || 0);
  if (manterVivo > 0 && transporte) {
    emissor.iniciarHeartbeat();
    console.log('Emissor vivo por ' + manterVivo + 's com heartbeat a cada 15s. ' +
      'Matar o processo agora marca o agente como desconectado no banco.');
    await new Promise((r) => setTimeout(r, manterVivo * 1000));
  }
  await emissor.fechar();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
