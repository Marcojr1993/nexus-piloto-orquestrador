# Escrita por ponto único, releitura e marca de origem

Três regras da esteira, incorporadas em 30/12/2026 a partir de uma
referência que o Marco trouxe. O conceito é livre; a implementação
abaixo é nossa, sobre o desenho que o piloto já tinha.

## 1. Toda escrita passa por um ponto só

Nenhum agente escreve solto. Evento, BDD, relatório e status são
escritos por `scripts/escrita.js`, com payload fixo e esquema
fechado validado antes de escrever: tipo, destino e campos fora da
lista são rejeitados com erro claro, não ignorados.

Destinos com integração real hoje:

| Destino | O que escreve | Adaptador |
|---|---|---|
| `arquivo` | arquivo da rodada, BDD e relatório em `tarefas/` e `relatorios/` | `adaptadorArquivo`, `adaptadorTexto` |
| `firebase` | estado e trilha do canal ao vivo | `adaptadorFirebase` |

Destinos futuros, interface documentada e ainda sem integração:
escrever neles hoje é rejeitado com `DESTINO_NAO_IMPLEMENTADO`,
porque integração que não existe não pode fingir que escreveu.
Quando existirem, entram como adaptador novo atrás do mesmo
contrato, sem mudar quem chama:

| Destino | Payload fixo previsto | Releitura prevista |
|---|---|---|
| `jira` | `{ card, status, comentario }`, comentário com link de evidência | reler o card e conferir status e comentário |
| `gerenciador-testes` | `{ caso, resultado, evidencia }` | reler o caso e conferir resultado gravado |
| `github` | `{ branch, arquivos, mensagem }` via script, nunca escrita solta | reler o commit e conferir arquivos e mensagem |

Um teste varre `scripts/` e falha se algum script gravar arquivo
ou publicar fora de `scripts/escrita.js`.

## 2. Relê o status depois de escrever

Retorno de sucesso não basta, é o mesmo padrão de validar o
conteúdo da resposta em vez do código 200. Depois de escrever, o
ponto único relê a fonte e compara o conteúdo campo a campo:

- Arquivo: relê o JSON ou texto do disco.
- Firebase: relê cada caminho publicado, estado do agente, trilha
  do evento e cabeçalho da rodada, conferindo `seq` e conteúdo.
- Divergência vira erro `DIVERGENCIA_RELEITURA` com os campos que
  diferem. No emissor, divergência entre arquivo e banco deixa
  `publicado` falso e o comando sai com erro: a trilha oficial
  continua no arquivo e o canal é reconciliado, nunca sucesso
  fingido.

## 3. Marca de origem em tudo que o agente cria

Toda escrita carrega `origem: { autor, natureza }`, autor da lista
fechada de agentes e emissores, natureza `ia` ou `humano` coerente
com o autor. Sem marca, a escrita é rejeitada antes de acontecer.
Em texto, a marca entra como comentário no cabeçalho; no evento,
entra no registro do arquivo da rodada junto de quem registrou.

A marca vira métrica no relatório: `scripts/medir-origem.js` conta
eventos e artefatos por natureza e o fiscal lê a proporção IA
contra humano. Número só nasce de registro real. Artefato antigo
sem autoria registrada aparece como não registrado e fica fora da
proporção.

    node scripts/medir-origem.js eventos/rodada-001.json --markdown

## Prova

`tests/escrita.spec.js` roda no CI junto da suíte: escrita fora do
contrato rejeitada sem o adaptador ser chamado, releitura pegando
divergência forçada, emissor só declarando publicado depois de
reler, nenhum script escrevendo fora do ponto único e a métrica
das rodadas 001 e 002 calculada do registro. Desligar a conferência
da releitura faz os testes de divergência falharem, prova por
quebra deliberada registrada na entrega desta mudança.
