# Piloto Orquestrador Nexus

Case do Marco: uma esteira de agentes de qualidade com IA, orquestrada
pelo Nexus e executada pelo Claude Code, com o Git como ponte.

## Como funciona

1. O Nexus lê a demanda, monta o BDD e escreve a tarefa em `tarefas/`,
   seguindo o contrato de `harness/contrato-da-tarefa.md`.
2. O Marco aprova o BDD antes de virar código.
3. O executor, Claude Code dentro deste repositório, pega a tarefa,
   constrói o teste em Playwright usando o MCP para mapear os
   seletores reais na tela, roda e abre um pull request.
4. O Nexus revisa o pull request contra `harness/checklist-qualidade.md`
   e traz o pacote para o Marco aprovar ou devolver.
5. Diagnóstico de defeito só vira card depois da aprovação do Marco.

## Estrutura

- `agentes/` definição dos seis agentes da esteira
- `tarefas/` tarefas geradas pelo orquestrador, uma por demanda
- `specs/` cenários BDD aprovados
- `docs/` base de conhecimento do projeto alvo
- `harness/` regras, contrato da tarefa e checklist de qualidade

## Os seis agentes

1. Leitor de card, transforma a demanda em BDD, mapeamento e riscos
2. Construtor Playwright, escreve o teste a partir do BDD aprovado
3. Revisor, confere o checklist item a item, com evidência
4. Executor, roda a suíte e coleta evidências
5. Fiscal de efetividade, confere se o teste prova o que promete
6. Diagnóstico, classifica a falha e propõe o defeito

A pergunta central de toda revisão: esse teste passaria mesmo se
estivesse quebrado? Se sim, ele não prova nada.

## Como rodar os testes

Pré-requisito: Node 18 ou mais novo.

    npm ci
    npx playwright install chromium
    npm test

Para ver executando na tela, com a janela do navegador aberta:

    npm run test:headed

A suíte roda contra o Sauce Demo público, https://www.saucedemo.com,
sem servidor local. Evidência de falha, trace e screenshot, fica em
`test-results/`. A saída de cada rodada do piloto fica em
`evidencias/`.
