# Revisão crítica dos agentes do Piloto Orquestrador Nexus

Data: 30/12/2026. Pedido do Marco: rever os agentes e ver onde dá
para melhorar. Análise para decisão, nenhum código alterado.
Base: rodadas 001 e 002 reais, relatórios, tarefas, checklist,
plano do painel ao vivo e o trabalho de escrita única, releitura e
marca de origem incorporado em 30/12.

## Resumo executivo

A esteira tem seis papéis bem desenhados e dois portões humanos
certos. O problema não é o desenho, é que hoje os agentes são
**papéis que o Nexus interpreta**, não contratos executáveis entre
processos. Nas rodadas 001 e 002 quem executou foi uma sessão só
fazendo todos os papéis em sequência, com o contexto inteiro
compartilhado. Isso provou o fluxo, mas não provou a separação:
revisor que lembra o que o construtor pensou não é revisor de
contexto limpo, é o mesmo cérebro conferindo o próprio trabalho.

Três fatos duros das rodadas:

1. **Diagnóstico nunca trabalhou.** Nas duas rodadas ele aparece
   como "prontidão", sem falha real para classificar. O agente que
   sustenta o segundo portão humano é o único sem nenhuma prova.
2. **Fiscal e revisor se sobrepõem.** O checklist do revisor já
   pergunta "esse teste passaria quebrado?", que é a pergunta
   inteira do fiscal. Nas rodadas, quem fez a prova por quebra
   deliberada foi o fiscal, mas nada no contrato impede o revisor
   de aprovar sem ela e o fiscal de virar carimbo depois.
3. **Executor é script, não agente.** Rodar Playwright, coletar
   screenshot, trace e relatório é determinístico. Chamar de agente
   infla a esteira, gasta contexto de IA com trabalho de máquina e
   enfraquece a venda: gestor atento pergunta por que precisa de
   IA para apertar o botão de rodar teste. Não precisa.

A melhoria de maior impacto não é agente novo, é **contrato
executável entre os que existem**: entrada e saída validadas por
esquema, contexto limpo de verdade para revisor e fiscal, e cada
agente com um teste que falharia se ele estivesse quebrado.

## Agente por agente

### 1. Leitor de card

- **Hoje**: recebe a demanda, entrega BDD, mapeamento funcional e
  de sessão, e riscos. Na prática o Nexus fez esse papel junto com
  a orquestração, sem separação registrada. Na rodada 002 nem a
  autoria do BDD ficou registrada, o relatório marca não
  registrado.
- **Forte**: os BDDs das duas rodadas nasceram com cenário
  negativo e risco escrito, não só caminho feliz. A regra "dúvida
  vira pergunta" funcionou.
- **Fraco**: entrada não tem formato. Demanda chega como texto
  livre e o leitor devolve texto livre. Em cliente real o card do
  Jira vem com critério de aceite incompleto, regra em Confluence
  desatualizada e comentário contraditório, e nada no contrato
  obriga o leitor a citar a fonte de cada cenário. Cenário sem
  fonte é onde a IA inventa regra de negócio com cara de verdade.
- **Risco concreto**: BDD bonito, aprovado pelo Marco, provando
  regra que ninguém pediu. O portão humano aprova o que lê, e o
  que ele lê já veio mastigado pelo leitor.
- **Melhoria**: saída do leitor com esquema fechado, cada cenário
  carregando fonte, card, página do Confluence ou "inferido, precisa
  confirmação", e lista explícita de perguntas abertas. Cenário
  inferido não passa do portão sem o Marco marcar. Custo baixo,
  é formato e validação no ponto único de escrita. Ganho: a
  invenção de regra vira visível antes do código, que é onde ela
  custa barato.

### 2. Construtor Playwright

- **Hoje**: recebe BDD aprovado, mapeia seletores via MCP na tela
  real, escreve spec e page object.
- **Forte**: evidência real nas duas rodadas, seletores data-test
  mapeados, total conferido ao centavo, nenhum sleep fixo.
- **Fraco**: o construtor também abre o PR e, na rodada 001,
  também foi quem registrou evidência. Quem constrói não deveria
  ser quem embala a própria entrega para aprovação, é o mesmo
  conflito do revisor. Segundo ponto: não há biblioteca de
  mapeamento reaproveitável, cada rodada remapeia a tela do zero.
  Na Globo o ganho de manutenção veio de MCP com contexto, aqui o
  mapeamento morre no fim da rodada.
- **Risco concreto**: em cliente com 200 telas, remapear tudo toda
  vez come o ganho que a esteira promete. E page object sem
  registro de quando o seletor foi visto pela última vez apodrece
  em silêncio.
- **Melhoria**: catálogo de seletores versionado no repositório,
  cada entrada com tela, seletor, data da última confirmação na
  tela real e rodada que confirmou. Construtor consulta antes de
  mapear, mapeia só o que falta ou venceu. Custo médio. Ganho:
  manutenção vira diff de catálogo, que é exatamente a história de
  venda do Marco na Globo, agora com prova no piloto.

### 3. Revisor

- **Hoje**: confere o checklist item a item com evidência.
- **Forte**: o checklist é bom, é o padrão Fabio virado régua, e
  inclui a seção "revisão de agente, a mesma régua".
- **Fraco**: revisão feita na mesma sessão que construiu. Contexto
  compartilhado significa que o revisor sabe a intenção do
  construtor e lê o teste com boa vontade. A imagem que o Marco
  trouxe acerta nisso: revisor de contexto limpo, só tarefa e
  plano, sem histórico. Hoje isso é intenção documentada, não
  mecanismo. Segundo: parte do checklist é verificável por script,
  sleep fixo, seletor por classe, asserção só de URL, segredo no
  código, package-lock presente. IA conferindo o que um linter
  confere é custo sem ganho e ainda pode errar.
- **Risco concreto**: revisor aprova teste fraco porque participou
  da construção, e o fiscal depois só confirma. Dois agentes, um
  cérebro, zero independência, e a esteira vende independência.
- **Melhoria**: dividir o revisor em duas camadas. Camada script,
  determinística, roda no CI e barra o mecânico. Camada IA, sessão
  nova com contexto limpo recebendo só tarefa, BDD e diff, sem o
  histórico da construção, julgando só o que exige julgamento,
  cobertura de risco e qualidade da asserção. Custo médio, o script
  é pequeno e a sessão limpa é disciplina de orquestração. Ganho:
  revisão que pode discordar de verdade.

### 4. Executor

- **Hoje**: roda a suíte e coleta evidências, vídeo, print e
  relatório.
- **Forte**: funciona, CI verde nas duas rodadas, evidência
  completa.
- **Fraco**: não é trabalho de agente. É `npm test` mais coleta de
  artefato. Manter como agente tem três custos: contexto de IA
  gasto à toa, um personagem a mais para explicar, e a pergunta
  óbvia do gestor sobre por que IA roda teste. Pior, execução por
  agente pode variar, execução por script é idêntica toda vez, e
  reprodutibilidade é item do próprio checklist.
- **Risco concreto**: em cliente, executor-agente vira ponto de
  falha não determinístico bem no meio da esteira, e a evidência
  perde a cadeia de custódia que o Marco exigiu na rodada 001.
- **Melhoria**: rebaixar executor a etapa determinística da
  esteira, script que roda, coleta, emite evento e publica
  evidência pelo ponto único de escrita. O personagem continua no
  painel, quem muda é quem faz o trabalho, máquina em vez de IA, e
  a marca de origem registra isso com honestidade. Custo baixo,
  o script já existe em pedaços, CI e emissor. Ganho: esteira mais
  barata, mais rápida e mais honesta na venda, IA só onde há
  julgamento.

### 5. Fiscal de efetividade

- **Hoje**: veredito se o teste prova o que promete, com prova por
  quebra deliberada nas duas rodadas.
- **Forte**: é o agente mais original da esteira e o que diferencia
  a oferta. Quebra deliberada falhando nas duas rodadas é a melhor
  evidência do piloto inteiro.
- **Fraco**: a prova por quebra hoje é manual e escolhida por quem
  construiu. Quebrar o total em 1 dólar prova aquela asserção, não
  prova as outras. Não há lista fechada de mutações por tipo de
  asserção, nem registro de quais asserções foram provadas e quais
  não. Fiscal também não tem poder de veto formal, o veredito é
  texto no relatório e o merge depende do Marco ler.
- **Risco concreto**: fiscal vira cerimônia, quebra a asserção mais
  fácil, declara efetivo, e a asserção fraca de verdade passa.
  É o "passaria mesmo se estivesse quebrado" aplicado ao próprio
  fiscal.
- **Melhoria**: catálogo de mutações por tipo de asserção, valor,
  texto de erro, presença, ausência, estado, e o fiscal roda a
  mutação aplicável a cada asserção nova, registrando provada ou
  não provada por asserção no relatório. Asserção não provada não
  bloqueia sozinha, mas aparece nomeada no pacote que o Marco
  aprova. Custo médio. Ganho: o fiscal vira medição, não opinião,
  e a métrica "asserções provadas sobre asserções novas" é número
  que gestor entende.

### 6. Diagnóstico

- **Hoje**: classifica falha em defeito de produto, teste frágil ou
  ambiente, e propõe o card. Portão do Marco antes de virar
  defeito.
- **Forte**: o desenho está certo, classificação antes de defeito é
  o que separa QA de gerador de card.
- **Fraco**: nunca foi exercitado. Zero falha real classificada,
  zero proposta de card, zero vez que o portão dele foi usado. É o
  agente com a promessa mais sensível, dizer que o produto está
  quebrado, e o único sem prova nenhuma. Também não tem entrada
  definida: recebe o quê, trace, vídeo, log, diff recente, histórico
  de flakiness? Sem isso, diagnóstico é chute com vocabulário
  técnico.
- **Risco concreto**: primeira falha real em cliente vira o teste
  do agente na frente do gestor, sem ensaio. Classificação errada
  ali queima a confiança da esteira inteira.
- **Melhoria**: rodada de ensaio com falha plantada de cada classe,
  defeito de produto simulado, seletor quebrado de propósito e
  ambiente fora do ar, e o diagnóstico classificando às cegas, sem
  saber qual é qual. Acerto e erro registrados no relatório, sem
  maquiagem. Custo baixo, é uma rodada curta no Sauce Demo com
  quebras controladas. Ganho: o segundo portão passa a ter prova, e
  a classificação ganha entrada definida a partir do que o ensaio
  mostrar que falta.

### Nexus orquestrador

- **Hoje**: lê demanda, monta tarefa, distribui, revisa PR, traz o
  pacote para aprovação, emite eventos.
- **Forte**: a orquestração funcionou nas duas rodadas e nas sete
  entregas de painel, com proveniência e honestidade de replay
  contra ao vivo.
- **Fraco**: o orquestrador acumula leitor, revisor e embalador de
  evidência, ou seja, ele é parte interessada no sucesso da rodada
  que ele mesmo apresenta para aprovação. Segundo: orquestração
  hoje depende de sessão de chat viva. Se a sessão cai no meio, a
  rodada para sem estado retomável, o heartbeat marca desconectado
  mas ninguém retoma. Terceiro: não há fila nem paralelismo, uma
  rodada por vez, o que em cliente com dezenas de cards vira gargalo
  no Marco e no Nexus ao mesmo tempo.
- **Risco concreto**: gargalo humano disfarçado de portão de
  qualidade. Se tudo passa pelo Marco aprovar BDD, diagnóstico e
  merge, a esteira escala até a agenda dele e para.
- **Melhoria**: estado da rodada retomável a partir do arquivo de
  eventos, qualquer sessão nova lê onde parou e continua, e
  política de portão por risco, BDD de fluxo crítico passa pelo
  Marco, BDD de fluxo conhecido com fonte citada pode seguir com
  amostragem. Custo médio. Ganho: a esteira sobrevive a queda de
  sessão e o portão vira decisão de risco, não fila.

### Portão do Marco

- **Hoje**: aprova BDD antes do código, diagnóstico antes do
  defeito, merge no fim.
- **Forte**: é o desenho certo e o argumento de venda mais forte,
  humano decide, IA executa.
- **Fraco**: aprovação hoje é texto no chat, "aprovado", sem
  registro estruturado do que exatamente foi aprovado, qual versão
  do BDD, com quais perguntas abertas aceitas. Se o BDD mudar
  depois da aprovação, nada detecta. Na rodada 002 a aprovação tem
  horário, 19:15, mas não tem hash do que foi aprovado.
- **Risco concreto**: construtor entrega cenário diferente do
  aprovado e ninguém percebe, porque aprovação sem vínculo com o
  artefato é aprovação de intenção, não de conteúdo.
- **Melhoria**: aprovação registrada pelo ponto único de escrita
  com hash do artefato aprovado, e o construtor só aceita tarefa
  cujo BDD bate com o hash. Mudou o BDD, aprovação caduca e volta
  para o portão. Custo baixo, hash e validação. Ganho: portão vira
  mecanismo, não conversa, e a marca de origem ganha o par
  aprovador e aprovado.

## Sobreposições e contexto que vaza

- **Revisor e fiscal** dividem a mesma pergunta central. Separação
  limpa: revisor confere conformidade com o contrato e o checklist,
  fiscal mede efetividade por mutação. Um é leitura, outro é
  experimento. Hoje os dois são leitura com um experimento manual
  no fiscal.
- **Nexus, leitor e revisor** são a mesma sessão. O vazamento de
  contexto é total, e é o maior defeito estrutural da esteira hoje,
  porque invalida a independência que o desenho promete.
- **Construtor e executor** se misturam quando quem escreve roda e
  embala a própria evidência. Com executor virando script, essa
  sobreposição morre sozinha.
- **Diagnóstico e fiscal** vão se sobrepor na primeira falha real:
  teste que falha pode ser asserção fraca, que é fiscal, ou defeito,
  que é diagnóstico. O contrato precisa dizer quem classifica
  primeiro e com qual evidência, senão os dois opinam e o Marco
  arbitra sem critério.

## Onde falta negative case

- Nenhum agente tem teste do próprio comportamento. A esteira testa
  o Sauce Demo, ninguém testa a esteira. Leitor recebendo card sem
  critério de aceite, construtor recebendo BDD sem aprovação,
  revisor recebendo teste com sleep fixo, fiscal recebendo asserção
  vazia, diagnóstico recebendo falha de ambiente: nenhum desses
  casos foi rodado.
- O emissor e as regras do Firebase têm negative case provado,
  escrita negada, evento inválido rejeitado. Os agentes, não. A
  infraestrutura está mais provada que a inteligência, e é a
  inteligência que está à venda.

## Escala para cliente real, Jira, Xray e Confluence

- **Entrada**: leitor precisa ler card, critérios e Confluence com
  citação de fonte, e lidar com regra contraditória entre card e
  página. Hoje não há adaptador nem formato.
- **Saída**: caso de teste precisa nascer no Xray ligado ao card,
  resultado precisa voltar para a execução do Xray, defeito precisa
  nascer no Jira ligado à evidência. O ponto único de escrita já
  documentou esses destinos como interface futura, falta o primeiro
  adaptador real provar o contrato.
- **Permissão**: em cliente, agente escrevendo em Jira com a conta
  do Marco é risco político e de auditoria. Marca de origem ajuda,
  mas o desenho precisa de identidade própria da esteira com
  permissão mínima, igual à claim do emissor no Firebase.
- **Volume**: uma rodada por vez e três aprovações do Marco por
  rodada não escalam para dezenas de cards. Portão por risco e
  estado retomável são pré-requisito, não otimização.
- **Dado sensível**: card de cliente não pode ir para canal público
  nem para contexto sem necessidade. O esquema fechado do emissor
  já barra campo fora da lista, falta a mesma disciplina na entrada
  do leitor, o que ele pode ler e o que ele pode repetir.

## Ranking de melhorias, impacto contra esforço

| # | Melhoria | Impacto | Esforço | Por quê nesta ordem |
|---|---|---|---|---|
| 1 | Revisor e fiscal em sessão de contexto limpo, só tarefa, BDD e diff | Alto | Baixo | Sem independência, dois agentes são um só e a promessa central da esteira não se sustenta |
| 2 | Ensaio do diagnóstico com falha plantada das três classes, às cegas | Alto | Baixo | Único agente sem prova, e é o que acusa defeito de produto |
| 3 | Aprovação do Marco com hash do artefato, BDD alterado caduca aprovação | Alto | Baixo | Transforma portão de conversa em mecanismo, barato |
| 4 | Executor vira etapa determinística, script em vez de agente | Alto | Baixo | Mais barato, reprodutível e honesto na venda, IA só onde há julgamento |
| 5 | Leitor com saída em esquema fechado e fonte citada por cenário | Alto | Médio | Invenção de regra visível antes do código |
| 6 | Fiscal com catálogo de mutações por asserção e registro provada ou não | Alto | Médio | Fiscal vira medição, métrica que gestor entende |
| 7 | Camada script do revisor no CI, mecânico barrado por máquina | Médio | Baixo | Tira da IA o que linter faz melhor |
| 8 | Catálogo de seletores versionado com data de confirmação | Médio | Médio | Manutenção vira diff, história da Globo com prova |
| 9 | Estado da rodada retomável a partir do arquivo de eventos | Médio | Médio | Esteira sobrevive a queda de sessão |
| 10 | Portão por risco com amostragem para fluxo conhecido | Médio | Médio | Escala além da agenda do Marco, só depois do item 3 |
| 11 | Primeiro adaptador real do ponto único, Jira ou Xray | Alto | Alto | Prova o contrato em cliente, depende de acesso que hoje não existe |
| 12 | Teste de comportamento de cada agente, negative case da esteira | Médio | Médio | A inteligência passa a ser provada como a infraestrutura já é |

## Recomendação, o que fazer primeiro

Fazer os itens 1 a 4 juntos numa rodada só, a rodada 003 de
ensaio: fluxo novo curto no Sauce Demo, revisor e fiscal em sessão
limpa, executor como script emitindo evento, aprovação com hash, e
no meio uma falha plantada para o diagnóstico classificar às cegas.
Uma rodada prova quatro melhorias e ainda gera a evidência que
falta do diagnóstico. Depois, itens 5 e 6, leitor com fonte e
fiscal com mutação catalogada, que são o salto de qualidade
vendável. Adaptador de Jira e Xray só quando houver acesso real,
contrato sem destino real vira especulação.

## O que explicitamente não mexer agora

- **Painel e visual**: estão bons e provados, mexer é vaidade. O
  gargalo é independência dos agentes, não animação.
- **Número de agentes**: não criar agente novo. O problema é
  separação e contrato dos que existem, agente a mais agora só
  multiplica sobreposição.
- **Trocar de ferramenta de teste**: Playwright está provado nas
  duas rodadas e é a stack do cliente alvo. Trocar agora é recomeço
  sem ganho.
- **Automatizar a aprovação do Marco**: o portão humano é o
  argumento de venda. Automatizar a decisão destrói a oferta,
  automatizar o registro da decisão, item 3, fortalece.
- **Métrica de ganho percentual**: continua proibido inventar.
  Baseline primeiro, rodada real depois, número por último.
