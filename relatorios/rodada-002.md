# Rodada 002: Fluxo de compra do Sauce Demo

## Resumo de 30 segundos

| Campo | Valor |
|---|---|
| Tarefa | Automatizar a compra completa no Sauce Demo conferindo o total com imposto |
| Data | 29/12/2026 |
| Resultado | Concluída, merge feito após aprovação do Marco |
| Cenários | 9 de 9 verdes, suíte completa de login e compra |
| Tempo de execução | 14,2s |
| Total conferido | $32.39, mochila $29.99 mais imposto $2.40, centavo a centavo |
| CI | Verde |
| Pull request | [#2](https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/2) |
| Estado final | Merge feito; o arquivo de eventos registra o estado no momento da entrega, aguardando aprovação |

## Prova

| Item | Registro |
|---|---|
| Commit do código | `4fed8573472c60f485fc251d4ddbe4d7101f5df4` |
| Commit das evidências | `2f47372bdf6e4e0952d70d46ee38f420e6c63f3a` |
| Commit do merge | `4cdb93501070bdc271eceb91652402e52a5b9c73` |
| Execuções do CI | https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52625888054 e https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52625940333 |
| Prova da asserção | Total aumentado em $1 falhou e mensagem de erro trocada falhou; arquivos restaurados e rodada final verde |
| Screenshots | `evidencias/rodada-002-resumo.png`, `rodada-002-carrinho.png`, `rodada-002-revisao-total.png`, `rodada-002-compra-concluida.png`, `rodada-002-erro-sem-nome.png` |
| Resumo em texto | `evidencias/rodada-002.txt` |
| Eventos do replay | `eventos/rodada-002.json`, 12 eventos |

## Tempo por etapa

Segmento mensurável registrado: aprovação do BDD às 19:15 até a
execução às 19:16, **1min** incluindo mapeamento, construção e
revisão, que não têm horário próprio. As demais etapas são
não registrado.

| Etapa | Agente | Horário | Tempo | Fonte da medida |
|---|---|---|---|---|
| Aprovação do BDD | marco | 19:15 | não registrado | horário registrado, sem evento anterior com horário para medir intervalo |
| Mapeamento | leitor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Construção | construtor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Revisão | revisor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Execução | executor | 19:16 | 1min | segmento medido desde Aprovação do BDD (19:15) até esta etapa, incluindo as etapas intermediárias sem horário próprio |
| Prontidão | diagnostico | 29/12/2026 | não registrado | sem horário registrado no evento |
| Prova da asserção | fiscal | 29/12/2026 | não registrado | sem horário registrado no evento |
| Evidências | nexus | 29/12/2026 | não registrado | sem horário registrado no evento |
| Pull request | construtor | 29/12/2026 | não registrado | sem horário registrado no evento |
| CI | executor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Entrega | nexus | 29/12/2026 | não registrado | sem horário registrado no evento |
| Aguardando aprovação | marco | 29/12/2026 | não registrado | sem horário registrado no evento |

## Leitura do fiscal

- **Provou**: a esteira repete o ciclo num fluxo novo, com total
  conferido pelo conteúdo, cenário negativo de checkout sem nome e
  prova da asserção por quebra deliberada.
- **Não provou**: duração isolada de mapeamento, construção e
  revisão, nem ganho percentual; só o segmento de 1min entre a
  aprovação do BDD e a execução está medido.
- **Próxima rodada**: registrar início e fim por etapa com
  `scripts/registrar-evento.js` para a tabela nascer completa.
