# Plano do painel ao vivo — Piloto Orquestrador Nexus

Data: 30/12/2026. Estado: plano para aprovação do Marco. Nada foi criado, nenhuma conta aberta, nenhum código subido, nenhum custo assumido.

Objetivo: abrir o painel no celular e ver a rodada acontecendo, boneco por boneco, no segundo em que acontece, com proveniência honesta. Replay continua existindo, rotulado como replay. Ao vivo só é chamado de ao vivo quando o evento nasceu na execução real e chegou pelo canal em tempo real.

## 1. Serviço de tempo real: recomendação

### Recomendado: Firebase Realtime Database, plano Spark

Por quê, em uma frase: é o único dos candidatos que junta, de graça e sem cartão, canal em tempo real, estado atual guardado, histórico de eventos, regra de leitura pública e escrita protegida, sem precisar de servidor nosso no meio.

O que ele entrega para o nosso desenho:

- **Estado e evento no mesmo lugar.** O painel abre no meio da rodada e lê o estado atual de cada boneco na hora, depois passa a receber mudança por mudança. Não precisa reconstruir nada a partir de histórico nem inventar snapshot.
- **Presença com `onDisconnect`.** Se o emissor cair, o próprio Firebase marca o agente como desconectado. Heartbeat vira rede de segurança, não a única prova de vida.
- **Regra de segurança declarativa.** Leitura pública só do nó público do piloto, escrita negada para todo mundo exceto a identidade emissora. A chave de escrita nunca vai para o painel.
- **Sem pausa por inatividade.** Diferente do Supabase Free, o projeto não dorme depois de uma semana parado. Painel de demonstração para gestor não pode acordar morto na hora de mostrar.
- **SDK de navegador pronto**, reconexão automática embutida, funciona na página estática atual do GitHub Pages sem mudar a hospedagem.

Limites do plano Spark conferidos na fonte oficial em 30/12/2026: 100 conexões simultâneas, 1 GB armazenado, 10 GB de download por mês, sem método de pagamento. Fonte: https://firebase.google.com/pricing e https://firebase.google.com/docs/database/usage/limits

Região: o Realtime Database só existe em Iowa, Bélgica e Singapura, sem região no Brasil. Fonte: https://firebase.google.com/docs/database/locations . Para o Rio, Iowa é a mais próxima. Latência esperada é da ordem de centenas de milissegundos, imperceptível para boneco andando e cartão de pensamento. Não é jogo de tiro, é esteira de qualidade. Se um dia latência virar requisito, a migração é para Cloudflare Durable Objects, item abaixo.

### Alternativas avaliadas e descartadas, com motivo

| Serviço | Gratuito conferido em 30/12/2026 | Por que não agora |
|---|---|---|
| Supabase Realtime | 200 conexões simultâneas, 2 milhões de mensagens/mês, região em São Paulo. Fontes: https://supabase.com/docs/guides/realtime/limits e https://supabase.com/docs/guides/realtime/pricing | Projeto gratuito pausa após cerca de 7 dias de baixa atividade, fonte https://supabase.com/docs/guides/platform/free-project-pausing . Para painel que o Marco abre quando quer mostrar, pausa é o pior defeito possível. Além disso exige modelar tabela, RLS e canal, mais peças que o Firebase para o mesmo resultado. Fica como plano B se um dia quisermos Postgres de verdade. |
| Ably | 500 usuários ativos/mês, 6 milhões de mensagens/mês, 500 conexões simultâneas, sem cartão. Fonte: https://ably.com/docs/platform/pricing/free | É mensageria pura, não guarda estado atual. Para abrir no meio da rodada precisaríamos de histórico mais reconstrução, e o navegador exige token emitido por servidor nosso, fonte https://ably.com/docs/auth/token.md . Ou seja, volta a precisar de um servicinho, que é justamente o que o nível 2 quer evitar. |
| Pusher Channels | Sandbox gratuito com 100 conexões simultâneas e 200 mil mensagens/dia, cluster `sa1` em São Paulo. Fontes: https://pusher.com/channels/use-cases/collaboration-and-activity-feeds/ e https://pusher.com/docs/channels/miscellaneous/clusters/ | Mesmo problema do Ably, sem estado guardado e com autenticação que pede endpoint nosso para canal privado. Cluster em São Paulo é ótimo, mas não compensa montar snapshot e auth por fora. Primeiro plano pago salta para US$ 49/mês. |
| Cloudflare Durable Objects | Workers Free com 100 mil requisições/dia e 13.000 GB-s/dia de duração. Fonte: https://developers.cloudflare.com/durable-objects/platform/pricing/ | É o caminho de produto, nível 3: controle total, WebSocket com hibernação, estado em SQLite na borda. Mas é código nosso para escrever, testar e operar. Para provar o ao vivo agora, é complexidade antes da prova. Fica como destino quando virar oferta da consultoria. |
| Servidor próprio com SSE | Custo de uma VPS pequena ou free tier de hospedagem | Mais uma máquina para manter viva, com deploy, TLS, monitoramento e conta para pagar. Simplicidade manda descartar nesta etapa. |

## 2. Desenho dos eventos

### Princípio

Dois nós no banco, nada além disso:

- `estado`: fotografia atual da rodada, um objeto por agente mais o cabeçalho da rodada. É o que o painel lê ao abrir.
- `eventos`: lista append-only da rodada, na ordem, com horário real. É a trilha de proveniência e a matéria-prima do relatório e do replay futuro.

Toda mudança escreve nos dois, na mesma operação quando der: atualiza o estado do agente e acrescenta o evento. Assim estado e trilha nunca contam histórias diferentes.

### Esquema do evento

```json
{
  "versao": 1,
  "rodadaId": "003",
  "seq": 7,
  "tipo": "etapa.iniciada",
  "agente": "construtor",
  "etapa": "Construção",
  "estado": "trabalhando",
  "fazendo": "Escrevendo o spec de ordenação do catálogo",
  "pensando": "Seletor do dropdown mapeado na tela real, falta o negativo de ordem inversa",
  "entregaPara": null,
  "resultado": null,
  "link": null,
  "emissor": "executor-claude-code",
  "ocorridoEm": "2026-12-30T17:02:11.000-03:00"
}
```

Campos:

- `versao`: número do esquema. Mudou o formato, sobe a versão, painel antigo ignora o que não conhece em vez de quebrar.
- `rodadaId`: identificador da rodada, o mesmo dos arquivos `eventos/rodada-XXX.json` de hoje.
- `seq`: sequência crescente dentro da rodada, atribuída pelo emissor orquestrador. Painel usa para ordenar, detectar buraco e descartar duplicado.
- `tipo`: um dos tipos fechados abaixo. Tipo novo só entra com versão nova.
- `agente`: id fechado, `nexus`, `leitor`, `construtor`, `revisor`, `executor`, `fiscal`, `diagnostico`, `marco`.
- `etapa`: nome curto da etapa da esteira, Card, BDD, Mapeamento, Construção, Revisão, Execução, Diagnóstico, Fiscal, Evidências, Pull request, CI, Aprovação.
- `estado`: estado do boneco, lista fechada abaixo.
- `fazendo`: frase curta em pt-BR, é o que aparece no cartão do hover. Obrigatório em evento de trabalho.
- `pensando`: frase curta em pt-BR, balão de pensamento e cartão. Obrigatório quando o agente está analisando, opcional no resto.
- `entregaPara`: id do agente que recebe o pacote, ou `null`.
- `resultado`: objeto pequeno e fechado quando houver número real, por exemplo `{ "cenarios": "9 de 9", "tempoSegundos": 14.2, "ci": "verde" }`. Número só nasce de execução real, nunca de estimativa.
- `link`: URL pública de prova quando existir, PR, CI, commit. Nunca link interno, nunca URL assinada.
- `emissor`: quem emitiu, `nexus`, `executor-claude-code`, `ci-github`, `marco`. Proveniência de quem afirmou o fato.
- `ocorridoEm`: horário real do fato em ISO 8601 com fuso. O servidor também grava o horário de chegada, e divergência grande entre os dois aparece no relatório como sinal de relógio errado, não é escondida.

### Tipos de evento

- `rodada.iniciada`, `rodada.concluida`, `rodada.falhou`
- `etapa.iniciada`, `etapa.concluida`, `etapa.falhou`
- `agente.pensando`, `agente.entregou`
- `aprovacao.solicitada`, `aprovacao.concedida`, `aprovacao.recusada`
- `ci.iniciado`, `ci.concluido`
- `heartbeat`

### Estados do boneco

`aguardando`, `trabalhando`, `pensando`, `entregando`, `esperando-aprovacao`, `sucesso`, `falha`, `desconectado`. Cada estado tem animação própria já existente no visual novo, e estado em texto no cartão, sem depender só de cor.

### Aprovação do Marco

Pedido de aprovação é evento `aprovacao.solicitada` com etapa e o que está sendo pedido, por exemplo BDD antes do código ou diagnóstico antes do defeito. O boneco do Marco acende no portão e a esteira para de verdade, não é encenação. A resposta entra como `aprovacao.concedida` ou `aprovacao.recusada` emitida pelo Nexus quando o Marco decide no chat. O painel público não aprova nada, ele só mostra. Botão de aprovação no painel é nível 3, com login.

### Heartbeat e agente vivo

Emissor ativo manda `heartbeat` a cada 15 segundos com o agente e a etapa atual. Painel considera o agente vivo se o último heartbeat tem menos de 45 segundos. Passou disso sem evento de conclusão, boneco entra em `desconectado` com o texto "sem sinal desde HH:MM:SS", nunca continua fingindo trabalho. O `onDisconnect` do Firebase cobre a queda brusca de conexão do emissor.

### Abrir no meio da rodada

Painel lê `estado` uma vez, desenha todos os bonecos já na posição e no estado certos, e só então assina as mudanças. Evento que chegar com `seq` menor ou igual ao último aplicado é descartado. Buraco de sequência mostra aviso discreto de reconexão e relê o estado, em vez de animar por cima de informação faltante.

## 3. Quem emite e como

Um único módulo emissor no repositório, evolução do `scripts/registrar-evento.js` atual: mesma chamada grava no arquivo JSON da rodada e publica no Firebase. Arquivo continua sendo a trilha versionada no Git, canal é o espelho ao vivo. Se o canal cair, a rodada não para, o arquivo guarda tudo e o relatório sai igual.

Emissores:

- **Nexus orquestrando aqui**: abertura e fechamento de rodada, pedidos e registros de aprovação, entrega entre agentes quando é ele quem coordena.
- **Executor, Claude Code ou equivalente**: início e fim das etapas que ele executa, construção, execução, evidências, sempre com `fazendo` e `pensando` reais da tarefa, não texto genérico.
- **CI do GitHub**: passo no workflow emite `ci.iniciado` e `ci.concluido` com link da execução e resultado real. Segredo do emissor mora nos secrets do repositório, nunca no YAML.
- **Marco**: não emite direto, a decisão dele entra pelo Nexus com `emissor: marco` somente quando ele decidiu de fato no chat.

Se um emissor cair no meio: heartbeat para, `onDisconnect` marca, painel mostra desconectado com horário, e a rodada é retomada emitindo `etapa.iniciada` de novo com o mesmo `seq` seguinte. Nada de estado zumbi trabalhando para sempre.

Chave de escrita: conta de serviço do Firebase guardada fora do repositório, em variável de ambiente na máquina do emissor e nos secrets do GitHub Actions. Painel público carrega só a configuração pública de leitura, que não é segredo, e a regra do banco nega escrita para qualquer um que não seja o emissor. Teste negativo obrigatório: tentar escrever com a configuração do painel tem que falhar, e esse teste entra na suíte da entrega.

## 4. Segurança e privacidade

Pode ir para o canal público, porque já é público no repositório: nome da rodada e da tarefa de exemplo, agentes, etapas, frases de fazendo e pensando sobre o piloto, resultados de suíte, links de PR e CI públicos, tempos medidos.

Nunca vai para o canal: segredo, token, senha, chave, URL assinada, código ou nome de cliente, dado pessoal de qualquer pessoa, conteúdo de card real de cliente, log bruto com dado sensível, caminho interno de empresa. Regra prática: se não pode ir para o README público do repositório, não vai para o evento. O emissor tem lista de campos permitidos e rejeita evento com campo fora do esquema, em vez de confiar em quem chama.

Separação piloto e cliente: piloto público mora no projeto Firebase do piloto, com leitura pública. Projeto de cliente, quando existir, nasce em projeto separado, sem leitura pública, um canal por cliente, e o painel dele só abre autenticado. Nada de misturar cliente no canal público nem com nome trocado.

Nível 3, quando virar oferta: login por usuário, um espaço por cliente com regra de leitura só para membros, aprovação pelo painel com identidade registrada, retenção e exportação de trilha, e avaliação de migrar o canal para Cloudflare Durable Objects com domínio próprio. O desenho de eventos acima não muda na migração, só troca o transporte, e é por isso que o esquema é fechado e versionado desde já.

## 5. Painel

- **Dois modos lado a lado e rotulados**: aba Ao vivo e aba Replay. Replay mantém as rodadas 001 e 002 como estão. Ao vivo mostra a rodada atual ou a última, com selo visível "AO VIVO" somente quando conectado e recebendo, e "sem rodada agora" quando não há execução.
- **Indicador de conexão** sempre visível: conectado, reconectando, desconectado, com horário do último evento recebido. Animação sem evento novo não finge progresso, boneco em espera fica em espera.
- **Reconexão automática** pelo SDK, com relêitura de estado ao voltar e descarte de evento repetido por `seq`.
- **Nenhuma rodada rodando**: sala em repouso, agentes em aguardando, cartão da última rodada com resultado e link do relatório, e convite para ver o replay. Nada de boneco trabalhando sem fato.
- **Celular**: mesmo layout responsivo atual, toque no boneco abre o cartão fazendo, pensando e última entrega, indicador de conexão legível sem zoom, e consumo de dados pequeno porque evento é JSON curto.

## 6. Etapas de implementação, com critério de pronto

Cada etapa só está pronta quando o teste dela falharia se estivesse quebrada. Sem isso, não prova nada.

1. **Projeto e regras.** Criar o projeto Firebase do piloto, banco em Iowa, regras de leitura pública do nó público e escrita só do emissor. Pronto quando: leitura pública funciona sem login e escrita com a configuração do painel é negada de verdade, com evidência das duas tentativas.
2. **Emissor.** Evoluir `registrar-evento.js` para gravar arquivo e publicar evento validado contra o esquema, com heartbeat e `onDisconnect`. Pronto quando: evento inválido, campo proibido e agente desconhecido são rejeitados antes de publicar, e matar o emissor no meio marca desconectado no banco.
3. **Painel ao vivo.** Aba Ao vivo lendo estado, assinando mudanças, indicador de conexão, reconexão e modo sem rodada. Pronto quando: abrir o painel no meio de uma sequência de eventos mostra o estado certo sem replay do começo, e derrubar a conexão mostra reconectando em vez de congelar fingindo.
4. **CI emitindo.** Workflow publica `ci.iniciado` e `ci.concluido` com link real. Pronto quando: uma execução vermelha de propósito aparece como falha no painel, não como sucesso, e o link abre a execução certa.
5. **Prova de ponta a ponta.** Rodada real curta, por exemplo ordenação do catálogo no Sauce Demo com BDD aprovado pelo Marco, emitindo do início ao fim, painel aberto no celular reagindo a cada etapa, aprovação no portão parando a esteira de verdade. Evidência: gravação ou sequência de screenshots com horário, eventos no banco batendo com o arquivo JSON da rodada e com o relatório, suíte e CI verdes, PR aberto para o Marco aprovar o merge.
6. **Documentação.** README do painel explicando ao vivo contra replay, como rodar, onde mora cada chave sem expor valor, e o que fazer se o canal cair. Pronto quando: outra pessoa consegue rodar seguindo só o README.

Ordem de grandeza honesta de esforço: etapa 1 é curta, configuração e regra. Etapa 2 é a maior peça de código, meio dia de trabalho focado em ordem de grandeza. Etapa 3 reaproveita o visual pronto, esforço médio. Etapa 4 é curta. Etapa 5 é uma rodada de verdade, com o tempo dela. Etapa 6 é curta. Sem promessa de prazo fechado, porque rodada real sempre pode revelar o que plano nenhum vê.

## 7. Custo, riscos e o que pode dar errado

Custo hoje: zero. Plano Spark sem cartão, painel continua no GitHub Pages, nenhum servidor nosso. Custo quando crescer: passar de 100 conexões simultâneas ou de 10 GB de download no mês exige o plano Blaze, que é pague pelo uso acima da cota gratuita, com os mesmos preços unitários da página oficial, US$ 5 por GB armazenado acima de 1 GB e US$ 1 por GB baixado acima da cota. Para o piloto e demonstrações, a cota gratuita sobra com folga larga, evento é JSON de poucos KB e audiência de gestor é dezenas de pessoas, não milhares. Alerta de orçamento entra junto com qualquer upgrade, nunca depois.

Riscos, sem maquiagem:

- **Limite de 100 conexões** se o link viralizar numa apresentação grande. Mitigação: o painel mostra sala cheia com honestidade e o replay continua aberto para todo mundo, e upgrade é decisão do Marco com custo na mesa antes.
- **Latência de Iowa** maior que a de São Paulo. Aceita neste nível porque o conteúdo é estado de esteira, não interação em milissegundos. Medir na prova de ponta a ponta e registrar o número real no relatório.
- **Emissor esquecido**: etapa executada sem emitir evento vira boneco parado e trilha com buraco. Mitigação: emissor dentro do caminho padrão da esteira, não passo manual opcional, e fiscal conferindo evento contra entrega no fechamento da rodada.
- **Frase de pensando vazando detalhe indevido** em projeto futuro. Mitigação: esquema fechado, lista de campos, regra do README público, e canal de cliente separado e autenticado no nível 3.
- **Dependência de terceiro gratuito** mudando regra. Mitigação: trilha oficial continua no Git, canal é espelho substituível, esquema versionado permite trocar o transporte sem redesenhar o painel.

## Decisão que falta do Marco

Aprovar este desenho e autorizar a etapa 1, criar o projeto Firebase do piloto na conta dele e configurar as regras, ou pedir ajuste de serviço, por exemplo preferir Supabase mesmo com a pausa, ou já nascer em Cloudflare assumindo mais código agora. Sem essa autorização, nada é criado.
