// Executor determinístico da esteira (rodada 003, melhoria 4).
// Quem roda a suíte é script, sem sessão de IA decidindo nada:
// emite etapa.iniciada, roda o Playwright, emite etapa.concluida
// ou etapa.falhou com o resultado real e origem máquina.
//
// Uso:
//   node scripts/executar-suite.js --rodada 003 [--sem-firebase]
//     [-- testes/ordenacao.spec.js ...argumentos do playwright]
//
// Sem credencial do emissor no ambiente, grava só o arquivo da
// rodada e declara isso na saída. Nunca finge prova ao vivo.
'use strict';
const { spawnSync } = require('child_process');
const path = require('path');
const { Emissor, TransporteFirebase } = require('./emissor');

async function main() {
  const argv = process.argv.slice(2);
  const separador = argv.indexOf('--');
  const opcoes = separador === -1 ? argv : argv.slice(0, separador);
  const argsPlaywright = separador === -1 ? [] : argv.slice(separador + 1);
  let rodada = '003';
  let semFirebase = false;
  for (let i = 0; i < opcoes.length; i++) {
    if (opcoes[i] === '--rodada') rodada = opcoes[++i];
    else if (opcoes[i] === '--sem-firebase') semFirebase = true;
  }

  let transporte = null;
  const temCredencial = Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS);
  if (!semFirebase && temCredencial) {
    transporte = await new TransporteFirebase().conectar();
  } else if (!semFirebase) {
    console.log('Sem credencial do emissor neste ambiente: ' +
      'eventos só no arquivo da rodada, prova ao vivo não aconteceu.');
  }

  const emissor = new Emissor({ transporte,
    tituloRodada: 'Rodada ' + rodada + ' - Ordenação do catálogo, ensaio',
    tarefa: 'tarefas/003-ordenacao-catalogo-ensaio.md' });
  const inicio = Date.now();
  await emissor.emitir({
    rodadaId: rodada, tipo: 'etapa.iniciada', agente: 'executor',
    etapa: 'Execução', estado: 'trabalhando',
    fazendo: 'Script determinístico rodando a suíte Playwright.',
    pensando: 'Mesma entrada, mesmo formato de evidência.',
    emissor: 'maquina',
  });

  const resultado = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['playwright', 'test', ...argsPlaywright],
    { cwd: path.join(__dirname, '..'), stdio: 'inherit' });
  const tempoSegundos = Math.round((Date.now() - inicio) / 100) / 10;
  const passou = resultado.status === 0;

  await emissor.emitir({
    rodadaId: rodada,
    tipo: passou ? 'etapa.concluida' : 'etapa.falhou',
    agente: 'executor', etapa: 'Execução',
    estado: passou ? 'sucesso' : 'falha',
    fazendo: passou
      ? 'Suíte executada pelo script, resultado verde registrado.'
      : 'Suíte executada pelo script, falha registrada sem maquiagem.',
    pensando: 'Resultado vem do processo, não de relato de agente.',
    emissor: 'maquina', entregaPara: 'fiscal',
    resultado: { tempoSegundos },
  });
  await emissor.fechar();
  process.exit(resultado.status == null ? 1 : resultado.status);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
