// Emissor de eventos do painel ao vivo (etapa 2 do plano).
//
// A mesma chamada grava o evento no arquivo JSON da rodada (trilha
// oficial, versionada no Git) e publica no Firebase Realtime
// Database (espelho ao vivo): atualiza o estado do agente e
// acrescenta o evento append-only na mesma operacao multi-caminho,
// para estado e trilha nunca contarem historias diferentes.
//
// Autenticacao: token customizado com a claim emissor:true, assinado
// localmente com a chave da conta de servico. E assim de proposito:
// o Admin SDK escreveria por cima das regras de seguranca, e a regra
// "escrita so do emissor" deixaria de ser provada. Com token
// customizado, quem escreve e uma identidade autenticada comum e as
// regras valem de verdade, inclusive contra o proprio emissor.
//
// A chave mora fora do repositorio, em variavel de ambiente:
//   FIREBASE_SERVICE_ACCOUNT_JSON  conteudo JSON da conta de servico
//   ou GOOGLE_APPLICATION_CREDENTIALS  caminho do arquivo da chave
//   FIREBASE_API_KEY  chave web publica do app painel-piloto
//   FIREBASE_DATABASE_URL  opcional, padrao e o banco do piloto
// Nada disso passa pelo chat nem entra no Git.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { validarEvento, AGENTES } = require('./esquema-evento');
const { escrever, adaptadorArquivo, adaptadorFirebase } = require('./escrita');

const DATABASE_URL_PADRAO =
  'https://nexus-piloto-orquestrador-default-rtdb.firebaseio.com';
const HEARTBEAT_MS = 15000;

function agoraISO() {
  // ISO 8601 com fuso de Sao Paulo, no formato que as regras aceitam.
  const agora = new Date();
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo', hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(agora);
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  const ms = String(agora.getMilliseconds()).padStart(3, '0');
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}.${ms}-03:00`;
}

function estadoInicial(quando) {
  const agentes = {};
  for (const id of AGENTES) {
    agentes[id] = { estado: 'aguardando', fazendo: 'Sem rodada ao vivo agora.',
      atualizadoEm: quando };
  }
  return { versao: 1, atualizadoEm: quando, agentes };
}

// Token customizado assinado com a chave da conta de servico,
// carregando a claim que as regras exigem. Sem dependencia nova:
// RS256 com o crypto do proprio Node.
function tokenCustomizado(contaServico, uid) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  const cabecalho = b64({ alg: 'RS256', typ: 'JWT' });
  const corpo = b64({
    iss: contaServico.client_email,
    sub: contaServico.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: agora, exp: agora + 3600,
    uid, claims: { emissor: true },
  });
  const assinatura = crypto.createSign('RSA-SHA256')
    .update(cabecalho + '.' + corpo)
    .sign(contaServico.private_key)
    .toString('base64url');
  return cabecalho + '.' + corpo + '.' + assinatura;
}

function lerContaServico(env) {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
  }
  if (env.GOOGLE_APPLICATION_CREDENTIALS) {
    return JSON.parse(fs.readFileSync(env.GOOGLE_APPLICATION_CREDENTIALS, 'utf8'));
  }
  return null;
}

// Transporte real: SDK cliente do Firebase. E ele que da o
// onDisconnect de verdade, presenca que o REST nao tem.
class TransporteFirebase {
  constructor(opcoes = {}) {
    this.opcoes = opcoes;
    this.db = null;
    this._sdk = null;
  }

  async conectar() {
    const { initializeApp } = await import('firebase/app');
    const { getAuth, signInWithCustomToken, signInWithEmailAndPassword,
      connectAuthEmulator } = await import('firebase/auth');
    const { getDatabase, connectDatabaseEmulator, ref, get, set } =
      await import('firebase/database');
    this._sdk = await import('firebase/database');
    const env = this.opcoes.env || process.env;
    const emulador = this.opcoes.emulador || env.FIREBASE_DATABASE_EMULATOR_HOST;
    const app = initializeApp({
      apiKey: this.opcoes.apiKey || env.FIREBASE_API_KEY || 'emulador',
      databaseURL: this.opcoes.databaseURL || env.FIREBASE_DATABASE_URL ||
        DATABASE_URL_PADRAO,
      projectId: this.opcoes.projectId || env.FIREBASE_PROJECT_ID ||
        'nexus-piloto-orquestrador',
    }, 'emissor-' + Math.random().toString(36).slice(2));
    const auth = getAuth(app);
    this._auth = auth;
    this._app = app;
    this.db = getDatabase(app);
    if (emulador) {
      const [host, porta] = emulador.split(':');
      connectDatabaseEmulator(this.db, host, Number(porta));
      if (this.opcoes.authEmulador) {
        connectAuthEmulator(auth, this.opcoes.authEmulador, { disableWarnings: true });
      }
    }
    if (this.opcoes.emailSenha) {
      // Usuario dedicado com claim emissor, caminho alternativo
      // documentado no README e usado nos testes de emulador.
      await signInWithEmailAndPassword(auth,
        this.opcoes.emailSenha.email, this.opcoes.emailSenha.senha);
    } else {
    const token = this.opcoes.token || (() => {
      const conta = lerContaServico(env);
      if (!conta) {
        throw new Error('Sem credencial do emissor: defina ' +
          'FIREBASE_SERVICE_ACCOUNT_JSON ou GOOGLE_APPLICATION_CREDENTIALS ' +
          'fora do repositorio. Veja firebase/README.md, etapa 2.');
      }
      return tokenCustomizado(conta, 'esteira');
    })();
    await signInWithCustomToken(auth, token);
    }
    // Banco vazio (emulador novo): nasce em repouso honesto antes do
    // primeiro evento, porque a atualizacao parcial exige o estado.
    const atual = await get(ref(this.db, 'piloto/estado'));
    if (!atual.exists()) {
      await set(ref(this.db, 'piloto/estado'), estadoInicial(agoraISO()));
    }
    return this;
  }

  async publicar(caminhos) {
    const { ref, update } = this._sdk;
    await update(ref(this.db), caminhos);
  }

  // Releitura pos-escrita: o ponto unico confere o conteudo que
  // voltou do banco, nao so o retorno da publicacao.
  async ler(caminho) {
    const { ref, get } = this._sdk;
    const snap = await get(ref(this.db, caminho));
    return snap.exists() ? snap.val() : null;
  }

  async registrarDesconexao(agente) {
    const { ref, onDisconnect } = this._sdk;
    // So estado e fazendo: atualizadoEm continua sendo o ultimo sinal
    // real (heartbeat), e e dele que o painel tira o "sem sinal desde".
    await onDisconnect(ref(this.db)).update({
      [`piloto/estado/agentes/${agente}/estado`]: 'desconectado',
      [`piloto/estado/agentes/${agente}/fazendo`]:
        'Conexao do emissor caiu sem fechar a etapa.',
    });
  }

  async cancelarDesconexao() {
    const { ref, onDisconnect } = this._sdk;
    await onDisconnect(ref(this.db)).cancel();
  }

  async fechar() {
    // Sem goOffline e signOut o SDK mantem timers vivos e o processo
    // nao encerra, mesmo com os testes verdes.
    try { this._sdk.goOffline(this.db); } catch { /* ja fechado */ }
    try {
      const { signOut } = await import('firebase/auth');
      await signOut(this._auth);
    } catch { /* ja fechado */ }
    const { deleteApp } = await import('firebase/app');
    if (this._app) await deleteApp(this._app).catch(() => {});
  }
}

class Emissor {
  // opcoes: { transporte, diretorioEventos, tituloRodada, tarefa,
  //           heartbeatMs, agora } — transporte injetavel para teste.
  constructor(opcoes = {}) {
    this.transporte = opcoes.transporte || null;
    this.diretorio = opcoes.diretorioEventos ||
      path.join(__dirname, '..', 'eventos');
    this.tituloRodada = opcoes.tituloRodada || null;
    this.tarefa = opcoes.tarefa || null;
    this.heartbeatMs = opcoes.heartbeatMs || HEARTBEAT_MS;
    this._agora = opcoes.agora || agoraISO;
    this._timer = null;
    this._ultimoAgente = null;
    this._ultimoEstadoAgente = null;
    this._rodadaAtual = null;
  }

  _arquivo(rodadaId) {
    return path.join(this.diretorio, 'rodada-' + rodadaId + '.json');
  }

  _lerRodada(rodadaId) {
    const arquivo = this._arquivo(rodadaId);
    if (fs.existsSync(arquivo)) {
      return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    }
    return {
      rodada: rodadaId,
      titulo: this.tituloRodada || 'Rodada ' + rodadaId,
      tarefa: this.tarefa || 'não registrada',
      data: this._agora().slice(0, 10),
      resultado: { estado: 'Em andamento', cenarios: 'não registrado',
        tempo: 'não registrado', ci: 'não registrado',
        detalhe: 'não registrado', link: null },
      agentes: AGENTES.map((id) => ({ id })),
      eventos: [],
    };
  }

  // entrada: { rodadaId, tipo, agente, etapa, estado, fazendo,
  //   pensando?, entregaPara?, resultado?, link?, emissor,
  //   animacao?, destino?, inicio? }
  // animacao/destino/inicio sao do formato do painel (replay) e ficam
  // so no arquivo; o banco recebe apenas o esquema fechado.
  async emitir(entrada) {
    const rodada = this._lerRodada(entrada.rodadaId);
    const seq = rodada.eventos.reduce(
      (maior, e) => Math.max(maior, e.seq || e.ordem || 0), 0) + 1;
    const ocorridoEm = this._agora();
    // Validacao antes de gravar ou publicar qualquer coisa. Campo
    // fora do esquema na entrada tambem e rejeitado, nao ignorado.
    const { animacao, destino, inicio, ...doEsquema } = entrada;
    const evento = validarEvento(
      { ...doEsquema, versao: 1, seq, ocorridoEm });

    // Arquivo primeiro: e a trilha oficial. Se o canal cair, a rodada
    // nao para e o relatorio sai igual; a divergencia e reportada,
    // nunca escondida.
    const registro = {
      ordem: seq, seq,
      horario: ocorridoEm.slice(11, 16),
      agente: evento.agente, etapa: evento.etapa,
      status: evento.estado, estado: evento.estado,
      animacao: animacao || 'digitar', destino: destino || 'estacao',
      fala: evento.fazendo, fazendo: evento.fazendo,
      entrega: evento.entregaPara || null,
      tipo: evento.tipo, emissor: evento.emissor,
      origem: { autor: evento.agente,
        natureza: evento.emissor === 'maquina' ? 'maquina'
          : evento.agente === 'marco' ? 'humano' : 'ia',
        registradoPor: evento.emissor },
      ocorridoEm, fim: ocorridoEm,
    };
    if (evento.pensando) registro.pensando = evento.pensando;
    if (evento.resultado) registro.resultado = evento.resultado;
    if (evento.link) registro.link = evento.link;
    if (inicio) {
      registro.inicio = new Date(inicio).toISOString();
      registro.duracaoSegundos = Math.max(0,
        Math.round((Date.parse(ocorridoEm) - Date.parse(registro.inicio)) / 1000));
    }
    rodada.eventos.push(registro);
    // Ponto unico de escrita, com releitura: o arquivo so e
    // considerado gravado depois de reler e conferir o conteudo.
    await escrever({
      tipo: 'evento', destino: 'arquivo',
      origem: registro.origem,
      conteudo: rodada,
      adaptador: adaptadorArquivo(this._arquivo(evento.rodadaId)),
    });

    let publicado = false;
    let verificado = false;
    let erroPublicacao = null;
    if (this.transporte) {
      const situacao = evento.tipo === 'rodada.concluida' ? 'concluida'
        : evento.tipo === 'rodada.falhou' ? 'falhou'
        : evento.estado === 'esperando-aprovacao' ? 'aguardando-aprovacao'
        : 'em-andamento';
      const agenteEstado = { estado: evento.estado, fazendo: evento.fazendo,
        atualizadoEm: ocorridoEm };
      if (evento.pensando) agenteEstado.pensando = evento.pensando;
      if (evento.entregaPara) {
        agenteEstado.ultimaEntrega = 'Entregou para ' + evento.entregaPara +
          ' em ' + evento.etapa + '.';
      }
      const iniciadaEm = rodada.eventos[0].ocorridoEm || ocorridoEm;
      try {
        // Publica e RELE estado e trilha conferindo seq e conteudo.
        // Divergencia vira erroPublicacao e publicado fica false:
        // sucesso so depois da releitura bater.
        const escrita = await escrever({
          tipo: 'evento', destino: 'firebase',
          origem: registro.origem,
          conteudo: { caminhos: {
            [`piloto/eventos/${evento.rodadaId}/ev-${String(seq).padStart(4, '0')}`]: evento,
            [`piloto/estado/agentes/${evento.agente}`]: agenteEstado,
            'piloto/estado/atualizadoEm': ocorridoEm,
            'piloto/estado/rodada': {
              id: evento.rodadaId,
              titulo: (this.tituloRodada || rodada.titulo || 'Rodada ' + evento.rodadaId).slice(0, 160),
              situacao, iniciadaEm, ultimoSeq: seq,
            },
          } },
          adaptador: adaptadorFirebase(this.transporte),
        });
        verificado = escrita.verificado;
        publicado = verificado;
        this._ultimoAgente = evento.agente;
        this._ultimoEstadoAgente = agenteEstado;
        this._rodadaAtual = evento.rodadaId;
        this._ultimoEmissor = evento.emissor;
        if (this.transporte.registrarDesconexao) {
          await this.transporte.registrarDesconexao(evento.agente);
        }
      } catch (e) {
        erroPublicacao = e;
      }
    }
    return { evento, registro, publicado, verificado, erroPublicacao };
  }

  // Heartbeat: enquanto o emissor vive, renova o sinal do agente
  // atual no estado. Nao vira evento na trilha para nao inundar o
  // arquivo; quem prova a queda e o onDisconnect, heartbeat e a
  // rede de seguranca do "sem sinal desde".
  iniciarHeartbeat() {
    if (!this.transporte || this._timer) return;
    this._timer = setInterval(async () => {
      if (!this._ultimoAgente) return;
      const quando = this._agora();
      try {
        await escrever({
          tipo: 'status', destino: 'firebase',
          origem: { autor: this._ultimoAgente,
            natureza: this._ultimoEmissor === 'maquina' ? 'maquina'
              : this._ultimoAgente === 'marco' ? 'humano' : 'ia',
            registradoPor: this._ultimoEmissor },
          conteudo: { caminhos: {
            [`piloto/estado/agentes/${this._ultimoAgente}/atualizadoEm`]: quando,
            'piloto/estado/atualizadoEm': quando,
          } },
          adaptador: adaptadorFirebase(this.transporte),
        });
      } catch { /* canal caiu: onDisconnect e o painel contam a historia */ }
    }, this.heartbeatMs);
    if (this._timer.unref) this._timer.unref();
  }

  pararHeartbeat() {
    if (this._timer) clearInterval(this._timer);
    this._timer = null;
  }

  // Fechamento limpo: cancela o onDisconnect para o agente nao virar
  // desconectado depois de uma etapa que terminou de verdade.
  async fechar() {
    this.pararHeartbeat();
    if (this.transporte) {
      if (this.transporte.cancelarDesconexao) {
        await this.transporte.cancelarDesconexao().catch(() => {});
      }
      if (this.transporte.fechar) await this.transporte.fechar();
    }
  }
}

module.exports = { Emissor, TransporteFirebase, tokenCustomizado,
  estadoInicial, agoraISO, DATABASE_URL_PADRAO, HEARTBEAT_MS };
