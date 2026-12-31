// Aprovação com hash do artefato (rodada 003, melhoria 3).
// O hash cobre os blocos Gherkin da tarefa, normalizados e
// concatenados. Mudou palavra no BDD, hash muda, aprovação caduca
// e o construtor é barrado antes de escrever código.
'use strict';
const crypto = require('crypto');
const fs = require('fs');

function hashBdd(textoTarefa) {
  const blocos = [...textoTarefa.matchAll(/```gherkin\n([\s\S]*?)```/g)]
    .map((m) => m[1].replace(/\r\n/g, '\n').trim());
  if (blocos.length === 0) throw new Error('Nenhum bloco Gherkin na tarefa.');
  return crypto.createHash('sha256')
    .update(blocos.join('\n')).digest('hex');
}

function verificarAprovacao(caminhoTarefa, hashAprovado) {
  const atual = hashBdd(fs.readFileSync(caminhoTarefa, 'utf8'));
  if (atual !== hashAprovado) {
    const e = new Error('Aprovacao caducou: hash do BDD atual ' + atual +
      ' difere do aprovado ' + hashAprovado +
      '. Voltar ao portao do Marco com o diff.');
    e.codigo = 'APROVACAO_CADUCA';
    throw e;
  }
  return { aprovado: true, hash: atual };
}

module.exports = { hashBdd, verificarAprovacao };
