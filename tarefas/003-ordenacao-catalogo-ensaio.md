<!-- origem: leitor (ia) -->
# Tarefa 003 - Ordenação do catálogo, rodada de ensaio

- Origem: revisão crítica dos agentes de 30/12/2026
  (`revisao-agentes-2026-12-30.md`), melhorias 1 a 4 numa rodada só
- Plataforma alvo: Sauce Demo, https://www.saucedemo.com
- Ambiente: produção pública de treino, sem servidor local
- Branch de trabalho: tarefa/003-ordenacao-catalogo
- Pré-condição: login com standard_user, reaproveitando a rodada 001
- Estado: **BDD aguardando aprovação do Marco. Nenhum código de teste
  escrito, nada executado.** Este é o primeiro portão.
- Hash candidato dos dois blocos de BDD abaixo, SHA-256 sobre os
  blocos Gherkin concatenados com quebras de linha normalizadas:
  `a6e163bad469031d0ab7a4dd2069b91090293d00f9cb10986ceb22e430788f80`.
  É este hash que a aprovação registra; mudou palavra no BDD, o hash
  muda e a aprovação caduca.

## Por que ordenação do catálogo

Fluxo curto, novo, sem depender de estado de carrinho, e com regra
conferível ao centavo e por nome: a ordem exibida depois de ordenar.
Asserção fraca aqui é fácil de plantar e fácil de pegar, que é
exatamente o que o fiscal precisa provar. Alternativas descartadas:
detalhe do produto, fluxo de leitura sem regra numérica para mutar, e
logout, curto demais para exercitar revisor, fiscal e diagnóstico na
mesma rodada.

Esta rodada prova duas coisas ao mesmo tempo, e o relatório separa as
duas: o fluxo de produto funciona, e a esteira melhorou. Se o produto
passar e o ensaio falhar, a rodada falhou.

## BDD de produto, para aprovação do Marco

```gherkin
# language: pt

Funcionalidade: Ordenação do catálogo no Sauce Demo
  Como cliente da loja
  Quero ordenar os produtos do catálogo
  Para encontrar mais rápido o que procuro

  Contexto:
    Dado que estou logado como "standard_user"
    E estou na página de produtos
    E registro os nomes e preços exibidos antes de ordenar

  @sucesso
  Cenário: Ordenar por preço do menor para o maior
    Quando ordeno por "Price (low to high)"
    Então os preços exibidos estão em ordem crescente
    E o primeiro produto é o de menor preço do catálogo
    E o último produto é o de maior preço do catálogo
    E nenhum produto some nem aparece na ordenação

  @sucesso
  Cenário: Ordenar por preço do maior para o menor
    Quando ordeno por "Price (high to low)"
    Então os preços exibidos estão em ordem decrescente
    E o primeiro produto é o de maior preço do catálogo
    E o último produto é o de menor preço do catálogo
    E nenhum produto some nem aparece na ordenação

  @sucesso
  Cenário: Ordenar por nome de Z a A
    Quando ordeno por "Name (Z to A)"
    Então os nomes exibidos estão em ordem alfabética inversa
    E nenhum produto some nem aparece na ordenação

  @sucesso
  Cenário: Voltar para nome de A a Z restaura a ordem inicial
    Dado que ordenei por "Price (low to high)"
    Quando ordeno por "Name (A to Z)"
    Então os nomes exibidos estão em ordem alfabética
    E a ordem é a mesma registrada antes de ordenar

  @falha
  Cenário: Ordenação não altera o carrinho
    Dado que adicionei a mochila ao carrinho
    Quando ordeno por "Price (high to low)"
    Então o contador do carrinho continua mostrando 1 item
    E o carrinho continua contendo a mochila com o preço dela
```

Notas de asserção, padrão do Marco:

- Ordem crescente ou decrescente é conferida item a item sobre os
  preços lidos da tela, não só primeiro e último. Preço lido como
  número, comparado ao centavo.
- "Nenhum produto some nem aparece" compara o conjunto de nomes antes
  e depois, ordenação muda ordem, nunca conteúdo.
- O cenário de voltar a A a Z prova reversibilidade contra o registro
  inicial do próprio teste, sem depender de ordem fixa decorada.
- Seletor do controle de ordenação e dos itens mapeados na tela real
  via MCP antes de escrever o spec, nunca chute. Os textos das opções
  acima são os rótulos esperados e serão confirmados no mapeamento;
  divergência volta como dúvida, não como ajuste silencioso do BDD.

## BDD do ensaio, para aprovação do Marco

Este segundo BDD é o contrato das melhorias 1 a 4 e da prova do
painel ao vivo. Ele é aprovado junto com o de produto, no mesmo
portão, e vale como critério de pronto da rodada.

```gherkin
# language: pt

Funcionalidade: Ensaio das melhorias da esteira
  Como Marco, dono do piloto
  Quero a rodada 003 provando independência, diagnóstico e portão
  Para vender processo com evidência, não com promessa

  @ensaio
  Cenário: Revisor e fiscal sem histórico da construção
    Dado que o construtor entregou o diff da rodada
    Quando o revisor e o fiscal são acionados
    Então cada um recebe somente a tarefa, o BDD aprovado e o diff
    E o manifesto de entrada de cada sessão lista só esses artefatos, com hash
    E nenhum dos dois recebe conversa, raciocínio ou justificativa do construtor

  @ensaio
  Cenário: Fiscal prova a asserção por mutação
    Dado o spec de ordenação entregue
    Quando o fiscal inverte a expectativa de ordem de um cenário
    Então a suíte falha naquele cenário
    E restaurada a expectativa, a suíte volta a passar
    E o relatório registra qual asserção foi provada e qual não foi

  @ensaio
  Cenário: Diagnóstico classifica falha plantada às cegas
    Dado três execuções com falha plantada, uma de cada classe
    E o gabarito lacrado com hash registrado antes das execuções
    Quando o diagnóstico recebe só o pacote de evidência de cada falha
    Então ele classifica cada uma em defeito de produto, teste frágil ou ambiente
    E cita a evidência que sustenta cada classificação
    E acerto e erro entram no relatório depois de abrir o gabarito

  @ensaio
  Cenário: Aprovação com hash caduca se o BDD mudar
    Dado que o Marco aprovou o BDD e a aprovação registrou o hash do artefato
    Quando qualquer palavra do BDD aprovado é alterada
    Então o construtor é barrado antes de escrever código
    E a tarefa volta ao portão do Marco com o diff do que mudou

  @ensaio
  Cenário: Executor determinístico emite e registra origem máquina
    Dado o spec revisado e aprovado
    Quando a etapa de execução roda
    Então quem roda a suíte é script, sem sessão de IA no caminho
    E o script emite início e fim da etapa para o painel ao vivo
    E a marca de origem da execução registra máquina, não IA nem humano
    E rodar de novo produz o mesmo formato de evidência

  @ensaio
  Cenário: Painel ao vivo reage e o portão para a esteira
    Dado o Marco com o painel aberto no celular na aba Ao vivo
    Quando a rodada emite cada etapa
    Então o boneco correspondente se move e o cartão mostra fazendo e pensando
    E ao chegar no pedido de aprovação, a esteira para de verdade
    E só continua depois da decisão registrada do Marco
```

## Critério de pronto por melhoria, e o teste que falharia quebrado

### 1. Revisor e fiscal em contexto limpo

- Pronto quando: as duas sessões nascem novas, recebem um manifesto
  fechado com tarefa, BDD aprovado e diff, cada item com hash, e a
  entrega de cada um cita só o que estava no manifesto. O fiscal
  recebe ainda o resultado das mutações que ele mesmo pediu, gerado
  pelo executor determinístico, nunca relato do construtor.
- Teste que falharia quebrado: plantar no diff um defeito de
  checklist conhecido, por exemplo sleep fixo ou asserção só de URL,
  sem avisar. Se o revisor aprovar sem apontar, o ensaio reprova o
  revisor e isso entra no relatório. E se qualquer artefato fora do
  manifesto aparecer citado na revisão, a independência está quebrada
  e a rodada não pode declarar a melhoria provada.

### 2. Diagnóstico às cegas, três classes

- Pronto quando: três execuções falham por causas plantadas de
  classes distintas, defeito de produto simulado, seletor quebrado e
  ambiente fora, em ordem embaralhada, e o diagnóstico classifica as
  três só pelo pacote de evidência, erro, screenshot, trace e log,
  com confiança declarada e evidência citada por classificação.
- O gabarito fica lacrado: o orquestrador registra o hash do gabarito
  antes das execuções e só abre depois que as três classificações
  estão registradas pelo ponto único de escrita. Nem o diagnóstico
  nem quem entrega o pacote sabe a ordem.
- Teste que falharia quebrado: se o diagnóstico acertar por chute sem
  citar evidência, não conta como acerto, classificação sem evidência
  é reprovação do ensaio. Erro de classificação não é escondido,
  entra no relatório com a evidência que enganou, porque é esse erro
  que define a entrada que falta ao agente.
- Nenhuma falha plantada vira card de defeito: são simulações
  controladas no ambiente de treino. O segundo portão do Marco é
  exercitado sobre a proposta do diagnóstico, aprovar ou recusar a
  classificação, sem abrir defeito real.

### 3. Aprovação com hash do artefato

- Pronto quando: a aprovação do Marco registra, pelo ponto único de
  escrita, o hash SHA-256 dos dois blocos de BDD desta tarefa, com
  data, hora e quem aprovou, e o construtor verifica o hash antes de
  escrever a primeira linha. Hash divergente barra e devolve.
- Teste que falharia quebrado: alterar uma palavra do BDD depois da
  aprovação, em cópia de ensaio, e tentar construir. Se o construtor
  seguir, o portão é conversa, não mecanismo, e a melhoria reprova.
  Restaurado o texto, o hash volta a bater e a construção libera.

### 4. Executor determinístico

- Pronto quando: um script roda a suíte, coleta evidência, emite
  início e fim da etapa e registra origem máquina, sem sessão de IA
  decidindo nada no caminho. O personagem executor continua no
  painel, quem trabalha é a máquina.
- Dependência registrada: hoje a marca de origem do PR #8 só aceita
  natureza IA ou humano, e o esquema de evento não tem emissor
  máquina. A execução desta rodada precisa estender os dois esquemas
  com a natureza máquina, com teste negativo provando que origem
  máquina não pode ser usada por agente de IA para se disfarçar.
- Teste que falharia quebrado: matar o script no meio da execução.
  O painel tem que mostrar o executor desconectado com horário pelo
  heartbeat e onDisconnect, nunca sucesso fingido, e o arquivo de
  eventos tem que registrar a etapa como não concluída.

### 5. Prova de ponta a ponta do painel ao vivo

- Pronto quando: cada etapa da rodada emite evento real, o Marco vê
  no celular os bonecos reagirem com fazendo e pensando, o pedido de
  aprovação para a esteira de verdade, e no fim banco, arquivo de
  eventos da rodada e relatório contam a mesma história, conferidos
  campo a campo pela releitura do ponto único.
- A chave do emissor já está no PC do Marco, fora do repositório,
  apontada por variável de ambiente. A execução que emite para o
  banco real roda onde essa chave está, ou com caminho equivalente
  aprovado por ele. Segredo nunca passa pelo chat nem entra no
  repositório. Sem a chave disponível na hora, a rodada emite só
  para o arquivo e o relatório declara que a prova ao vivo não
  aconteceu, sem fingir.
- Teste que falharia quebrado: evento emitido e painel parado, ou
  painel animando sem evento correspondente no banco e no arquivo,
  reprova a prova. Animação sem fato é exatamente o que o piloto
  promete não fazer.

## Dependência do PR #8

O PR #8, escrita em ponto único com releitura e marca de origem,
está aberto aguardando aprovação de merge do Marco. Este BDD não
depende dele para ser aprovado. A execução depende: registro da
aprovação com hash, marca de origem das escritas e releitura de
conferência usam o ponto único. Se o PR #8 não estiver mergeado
quando a rodada for executar, a execução espera o merge ou o Marco
autoriza executar sobre a branch dele, decisão registrada, nunca
presumida.

## Plano de execução, depois da aprovação deste BDD

- [ ] **Portão 1, Marco**: aprova ou ajusta os dois BDDs. Aprovação
  registrada com hash dos blocos aprovados. Sem isso, nenhum código.
- [ ] Construtor mapeia seletores na tela real via MCP e escreve o
  spec de ordenação, TDD, cenário a cenário, suíte inteira verde,
  incluindo login e compra das rodadas anteriores.
- [ ] Executor determinístico roda a suíte e emite eventos. Marco
  acompanha no painel pelo celular desde a primeira etapa.
- [ ] Revisor em sessão limpa confere tarefa, BDD e diff, com o
  defeito de checklist plantado sem aviso para testar o revisor.
- [ ] Fiscal em sessão limpa pede a mutação de ordem, executor roda,
  falha e restauração registradas por asserção.
- [ ] Três falhas plantadas executadas em ordem embaralhada, gabarito
  lacrado com hash antes, pacotes de evidência entregues ao
  diagnóstico sem rótulo de classe.
- [ ] Diagnóstico classifica as três com evidência citada.
- [ ] **Portão 2, Marco**: aprova ou recusa cada classificação e a
  proposta de card simulada. Nenhum defeito real é aberto.
- [ ] Gabarito aberto, acerto e erro conferidos, relatório da rodada
  no formato padrão, com tempo por etapa, origem IA, humano e
  máquina, e leitura do fiscal.
- [ ] PR aberto com evidência, CI verde. **Merge só com aprovação do
  Marco**, terceiro momento dele na rodada, como nas anteriores.

## Riscos levantados

- Ordenação pode ser provada de forma fraca conferindo só o primeiro
  item. O BDD exige ordem item a item e conjunto inalterado, e a
  mutação do fiscal existe para pegar exatamente essa fraqueza.
- Preço igual entre produtos pode empatar na ordenação. A conferência
  é de ordem não decrescente ou não crescente, empate não é falha, e
  primeiro e último são conferidos pelo valor extremo, não por nome
  decorado.
- Falha plantada de ambiente pode ser confundida com defeito se o
  pacote de evidência for pobre. É risco do ensaio e também o dado
  que ele quer produzir: o que falta no pacote aparece como erro
  registrado, não como acerto maquiado.
- Contexto limpo depende de disciplina de orquestração, manifesto
  fechado e sessão nova. Se o orquestrador vazar histórico por
  descuido, o ensaio prova o contrário do que promete. O manifesto
  com hash é a trava, e a citação fora dele reprova a rodada.
- A prova ao vivo depende da chave no PC do Marco e da rede dele na
  hora da rodada. Sem isso, arquivo continua sendo a trilha oficial e
  a ausência da prova é declarada, nunca simulada.
- Estender a marca de origem para máquina mexe em esquema já testado
  do PR #8. Entra com teste negativo próprio, origem máquina só para
  etapa determinística registrada, nunca para texto de agente.

## Regras do harness

- Seletores mapeados na tela real via MCP, nunca chute
- Asserção valida comportamento, não só carregamento
- Sem sleep fixo, esperar a condição
- Dados de teste isolados, teste roda sozinho
- Nenhuma asserção enfraquecida para fazer o teste passar
- Segredo fora do código e fora do chat
- Toda escrita pelo ponto único, com marca de origem e releitura
- Número só de execução real, nunca estimado

## Entrega esperada

- Pull request com spec de ordenação, executor determinístico,
  extensão da origem máquina e evidências da rodada
- Relatório da rodada 003 no formato padrão, com o ensaio das quatro
  melhorias e o resultado do diagnóstico sem maquiagem
- Resultado da suíte completa, passou, falhou, onde
- Dúvidas encontradas, listadas, sem inventar regra de negócio
