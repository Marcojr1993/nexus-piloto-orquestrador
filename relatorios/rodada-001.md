# Rodada 001: Login do Sauce Demo

## Resumo de 30 segundos

| Campo | Valor |
|---|---|
| Tarefa | Automatizar os cenários de login do Sauce Demo com Playwright |
| Data | 29/12/2026 |
| Resultado | Concluída, merge feito |
| Cenários | 4 de 4 verdes (sucesso 2,4s, bloqueado 1,7s, senha inválida 1,8s, campos vazios 1,5s) |
| Tempo de execução | 8,4s |
| CI | Verde em 38s |
| Pull request | [#1](https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/1) |
| Estado final | Merge feito após aprovação do Marco |

## Prova

| Item | Registro |
|---|---|
| Commit do código | `ce3a5fd8abe5ae019cdf01fe3ae9787ecffe0801` |
| Commit do CI | `b9b2a1b190d5a63ceec86b5c7fa23e82779c1ab5` |
| Commit das evidências | `dfee9070fd8a1cd8ab6faee587d012cc2c53895d` |
| Commit do merge | `8c6edc4caf1886bb6f08d3afce7c14a8a335d21a` |
| Execução do CI | https://github.com/Marcojr1993/nexus-piloto-orquestrador/actions/runs/52622902266 |
| Prova da asserção | Duas quebras de propósito, o teste falhou nas duas; um erro não passou como outro |
| Screenshots | `evidencias/rodada-001-resumo.png`, `rodada-001-sucesso.png`, `rodada-001-bloqueado.png`, `rodada-001-senha-invalida.png`, `rodada-001-campos-vazios.png` |
| Resumo em texto | `evidencias/rodada-001.txt` |
| Eventos do replay | `eventos/rodada-001.json`, 13 eventos |

## Tempo por etapa

Só a execução tem horário registrado nesta rodada, 18:31. As demais
etapas foram registradas só com a data, então a duração delas é
não registrado. Não há segmento mensurável nesta rodada.

| Etapa | Agente | Horário | Tempo | Fonte da medida |
|---|---|---|---|---|
| Orquestração | nexus | 29/12/2026 | não registrado | sem horário registrado no evento |
| Aprovação do BDD | marco | 29/12/2026 | não registrado | sem horário registrado no evento |
| Mapeamento | leitor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Construção | construtor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Revisão | revisor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Execução | executor | 18:31 | não registrado | horário registrado, sem evento anterior com horário para medir intervalo |
| Prontidão | diagnostico | 29/12/2026 | não registrado | sem horário registrado no evento |
| Prova da asserção | fiscal | 29/12/2026 | não registrado | sem horário registrado no evento |
| Evidências | nexus | 29/12/2026 | não registrado | sem horário registrado no evento |
| Pull request | construtor | 29/12/2026 | não registrado | sem horário registrado no evento |
| CI | executor | 29/12/2026 | não registrado | sem horário registrado no evento |
| Aprovação final | marco | 29/12/2026 | não registrado | sem horário registrado no evento |
| Encerramento | nexus | 29/12/2026 | não registrado | sem horário registrado no evento |

## Origem, IA contra humano

Eventos da rodada: 13 no total, 11 de IA (84,6%) e 2 do humano (15,4%). Fonte: campo agente de cada evento em `eventos/rodada-001.json`.

| Artefato | Origem | Fonte do registro |
|---|---|---|
| BDD da tarefa 001 | nexus (ia) | evento 1 da rodada: Nexus montou o BDD e esperou aprovação |
| Aprovação do BDD | marco (humano) | evento de aprovação do BDD na rodada |
| Código do teste (tests/login.spec.js e pages/PaginaLogin.js) | construtor (ia) | evento de construção da rodada |
| Evidências (screenshots e resumo) | nexus (ia) | evento de evidências da rodada |
| Pull request | construtor (ia) | evento de pull request da rodada |
| Relatório padronizado da rodada | não registrado | relatório criado depois, na padronização; autoria não registrada na rodada |

Artefatos: 6 no total, 4 de IA, 1 do humano e 1 sem autoria registrada, fora da proporção.

## Leitura do fiscal

- **Provou**: login automatizado com seletores mapeados na tela real,
  asserção de comportamento com prova por quebra deliberada, CI verde
  e cadeia de proveniência por commit, PR e evidência.
- **Não provou**: tempo total da esteira nem ganho percentual nesta
  rodada; baseline de comparação não registrado.
- **Próxima rodada**: registrar horário por etapa para medir onde o
  tempo vai, em vez de só o tempo da suíte.
