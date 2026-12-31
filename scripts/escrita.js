// Ponto unico de escrita da esteira.
//
// Toda escrita da esteira passa aqui: evento, BDD, relatorio e
// status. Nenhum agente escreve solto. O contrato e o mesmo para
// qualquer destino:
//
//   1. Esquema fechado validado ANTES de escrever. Tipo, destino e
//      campos fora da lista sao rejeitados, nao ignorados.
//   2. Marca de origem obrigatoria: quem criou, agente ou humano.
//      E dela que nasce a metrica IA contra humano do relatorio.
//   3. Escreve pelo adaptador do destino, com payload fixo.
//   4. RELE a fonte e compara o conteudo, campo a campo. Retorno
//      de sucesso nao basta: se o que voltou diverge do que foi
//      escrito, e erro claro, nunca sucesso fingido.
//
// Destinos com integracao real hoje: arquivo da rodada e Firebase
// (canal ao vivo). Jira, gerenciador de testes e GitHub sao
// interface documentada em docs/escrita-ponto-unico.md: escrever
// neles hoje e rejeitado com erro explicito, porque integracao que
// nao existe nao pode fingir que escreveu.
'use strict';
const fs = require('fs');
const path = require('path');
const { AGENTES, EMISSORES } = require('./esquema-evento');

const TIPOS = ['evento', 'bdd', 'relatorio', 'status'];
const DESTINOS_REAIS = ['arquivo', 'firebase'];
const DESTINOS_FUTUROS = ['jira', 'gerenciador-testes', 'github'];
const AUTORES = [...AGENTES, ...EMISSORES.filter((e) => !AGENTES.includes(e))];
// Natureza maquina e so da etapa deterministica: autor executor
// registrado pelo emissor maquina. Agente de IA nao se disfarca.
const CAMPOS = ['tipo', 'destino', 'origem', 'conteudo', 'adaptador'];

function erro(mensagem, codigo) {
  const e = new Error('Escrita rejeitada: ' + mensagem);
  e.codigo = codigo || 'ESCRITA_INVALIDA';
  return e;
}

function validarOrigem(origem) {
  if (!origem || typeof origem !== 'object' || Array.isArray(origem)) {
    throw erro('marca de origem obrigatoria: { autor, natureza }.');
  }
  for (const campo of Object.keys(origem)) {
    if (!['autor', 'natureza', 'registradoPor'].includes(campo)) {
      throw erro('campo fora do esquema em origem: "' + campo + '".');
    }
  }
  if (!AUTORES.includes(origem.autor)) {
    throw erro('autor desconhecido: "' + origem.autor +
      '". Autores: ' + AUTORES.join(', ') + '.');
  }
  if (origem.natureza === 'maquina') {
    if (origem.autor !== 'executor' || origem.registradoPor !== 'maquina') {
      throw erro('natureza maquina so vale para autor executor ' +
        'registradoPor maquina; agente nao se disfarca de maquina.');
    }
  } else {
    const naturezaEsperada = origem.autor === 'marco' ? 'humano' : 'ia';
    if (origem.natureza !== naturezaEsperada) {
      throw erro('natureza de ' + origem.autor + ' precisa ser "' +
        naturezaEsperada + '", nao "' + origem.natureza + '".');
    }
  }
  if (origem.registradoPor != null &&
      !AUTORES.includes(origem.registradoPor)) {
    throw erro('registradoPor desconhecido: "' + origem.registradoPor + '".');
  }
  const limpa = { autor: origem.autor, natureza: origem.natureza };
  if (origem.registradoPor != null) limpa.registradoPor = origem.registradoPor;
  return limpa;
}

// Comparacao profunda com chaves ordenadas: reler e comparar o
// conteudo de verdade, nao a referencia nem o retorno da escrita.
function canonico(valor) {
  if (Array.isArray(valor)) return valor.map(canonico);
  if (valor && typeof valor === 'object') {
    const ordenado = {};
    for (const chave of Object.keys(valor).sort()) {
      if (valor[chave] !== undefined) ordenado[chave] = canonico(valor[chave]);
    }
    return ordenado;
  }
  return valor;
}

function divergencias(esperado, relido, caminho, achadas) {
  const a = canonico(esperado);
  const b = canonico(relido);
  if (JSON.stringify(a) === JSON.stringify(b)) return achadas;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    achadas.push(caminho || '(raiz)');
    return achadas;
  }
  for (const chave of new Set([...Object.keys(a), ...Object.keys(b)])) {
    divergencias(a[chave], b[chave],
      caminho ? caminho + '.' + chave : chave, achadas);
  }
  return achadas;
}

// escrever({ tipo, destino, origem, conteudo, adaptador })
// adaptador: { escrever(conteudoCarimbado), reler() -> conteudo }
// O carimbo de origem entra no conteudo quando ele e objeto; em
// texto, entra como cabecalho pelo adaptadorTexto.
async function escrever(artefato) {
  if (!artefato || typeof artefato !== 'object' || Array.isArray(artefato)) {
    throw erro('artefato precisa ser um objeto.');
  }
  for (const campo of Object.keys(artefato)) {
    if (!CAMPOS.includes(campo)) {
      throw erro('campo fora do esquema: "' + campo + '".');
    }
  }
  if (!TIPOS.includes(artefato.tipo)) {
    throw erro('tipo invalido: "' + artefato.tipo +
      '". Tipos: ' + TIPOS.join(', ') + '.');
  }
  if (DESTINOS_FUTUROS.includes(artefato.destino)) {
    throw erro('destino "' + artefato.destino + '" ainda nao implementado: ' +
      'interface documentada em docs/escrita-ponto-unico.md, ' +
      'integracao nao existe e nao finge que escreveu.',
      'DESTINO_NAO_IMPLEMENTADO');
  }
  if (!DESTINOS_REAIS.includes(artefato.destino)) {
    throw erro('destino invalido: "' + artefato.destino + '". Destinos: ' +
      [...DESTINOS_REAIS, ...DESTINOS_FUTUROS].join(', ') + '.');
  }
  const origem = validarOrigem(artefato.origem);
  if (artefato.conteudo == null ||
      typeof artefato.conteudo !== 'object') {
    throw erro('conteudo precisa ser um objeto com payload fixo.');
  }
  const adaptador = artefato.adaptador;
  if (!adaptador || typeof adaptador.escrever !== 'function' ||
      typeof adaptador.reler !== 'function') {
    throw erro('adaptador precisa de escrever() e reler(): ' +
      'sem releitura nao ha escrita confirmada.');
  }
  const carimbado = { ...artefato.conteudo, origem };
  await adaptador.escrever(carimbado);
  const relido = await adaptador.reler();
  const difs = divergencias(carimbado, relido, '', []);
  if (difs.length > 0) {
    const e = new Error('Divergencia na releitura apos escrever ' +
      artefato.tipo + ' em ' + artefato.destino + ': o que voltou ' +
      'difere do que foi escrito em ' + difs.slice(0, 8).join(', ') +
      '. Escrita nao confirmada, sucesso nao declarado.');
    e.codigo = 'DIVERGENCIA_RELEITURA';
    e.divergencias = difs;
    throw e;
  }
  return { verificado: true, origem, conteudo: carimbado };
}

// Adaptador de arquivo JSON: grava e relê o arquivo do disco.
function adaptadorArquivo(caminho) {
  return {
    escrever: async (conteudo) => {
      fs.mkdirSync(path.dirname(caminho), { recursive: true });
      fs.writeFileSync(caminho, JSON.stringify(conteudo, null, 2) + '\n');
    },
    reler: async () => JSON.parse(fs.readFileSync(caminho, 'utf8')),
  };
}

// Adaptador de texto (BDD, relatorio): a marca de origem entra como
// comentario no cabecalho e a releitura confere o texto inteiro.
function adaptadorTexto(caminho) {
  const montar = (conteudo) => {
    const cabecalho = '<!-- origem: ' + conteudo.origem.autor +
      ' (' + conteudo.origem.natureza + ') -->\n';
    const texto = String(conteudo.texto || '');
    return texto.startsWith('<!-- origem:')
      ? texto : cabecalho + texto;
  };
  return {
    escrever: async (conteudo) => {
      fs.mkdirSync(path.dirname(caminho), { recursive: true });
      fs.writeFileSync(caminho, montar(conteudo));
    },
    reler: async () => {
      const texto = fs.readFileSync(caminho, 'utf8');
      const m = /^<!-- origem: (\S+) \((\S+)\) -->\n/.exec(texto);
      return {
        texto: m ? texto.slice(m[0].length) : texto,
        origem: m ? { autor: m[1], natureza: m[2] } : null,
      };
    },
  };
}

// Adaptador do Firebase: publica os caminhos multi-caminho e relê
// cada caminho do banco para comparar com o que foi publicado. E
// aqui, e so aqui, que transporte.publicar e chamado.
function adaptadorFirebase(transporte) {
  let caminhos = null;
  let origem = null;
  return {
    escrever: async (conteudo) => {
      // conteudo: { caminhos: { caminho: valor }, origem } — a
      // origem ja viaja dentro do evento (campo emissor) e do
      // registro do arquivo; no banco nao entra campo fora das
      // regras, entao o adaptador publica so os caminhos.
      caminhos = conteudo.caminhos;
      origem = conteudo.origem;
      await transporte.publicar(caminhos);
    },
    reler: async () => {
      const relidos = {};
      for (const caminho of Object.keys(caminhos)) {
        relidos[caminho] = await transporte.ler(caminho);
      }
      return { caminhos: relidos, origem };
    },
  };
}

module.exports = { escrever, validarOrigem, adaptadorArquivo,
  adaptadorTexto, adaptadorFirebase, TIPOS, DESTINOS_REAIS,
  DESTINOS_FUTUROS };
