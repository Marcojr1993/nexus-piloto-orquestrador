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

Pré-requisito: Node 20 ou mais novo.

    npm ci
    npx playwright install chromium
    npm test

Para ver executando na tela, com a janela do navegador aberta:

    npm run test:headed

A suíte roda contra o Sauce Demo público, https://www.saucedemo.com,
sem servidor local. Evidência de falha, trace e screenshot, fica em
`test-results/`. A saída de cada rodada do piloto fica em
`evidencias/`.

## Sala de controle: o painel standalone

É a sala de controle visual da esteira: uma base espacial em pixel
art com os oito personagens da party, o Nexus orquestrando no centro,
cada agente na sua estação e o Marco no portão dourado de aprovação.
Serve para mostrar ao gestor, em tempo real, o que a esteira fez e o
que está acontecendo no GitHub. HTML, CSS e JavaScript puros, sem
framework e sem dependência externa.

### Rodar no desktop, em um comando

    npm run painel

Depois abra http://localhost:4173/painel/ no navegador. Para
encerrar, Ctrl+C no terminal.

### Publicar no GitHub Pages, para mostrar ao gestor

Ativar o Pages é uma configuração manual única no GitHub: Settings,
Pages, Source em Deploy from a branch, branch `main`, pasta
`/ (root)`. Feito isso uma vez, o painel fica público em
https://marcojr1993.github.io/nexus-piloto-orquestrador/painel/ e cada
merge na `main` atualiza a página sozinho.

### O que é ao vivo, tempo real e replay

- **Ao vivo** é a aba padrão do painel: lê o estado atual da rodada
  no Firebase Realtime Database e anima cada evento real quando ele
  acontece, com selo AO VIVO só quando conectado, indicador de
  conexão e horário do último evento. Sem rodada, a sala fica em
  repouso. É o canal que o emissor da esteira publica, com escrita
  protegida pelas regras do banco e leitura pública.
- **Tempo real** vem da API pública do GitHub, consultada a cada 15
  segundos: pull requests abertos, último commit da `main` e
  execuções recentes do CI, com link para cada um. É polling, então
  pode levar até 15 segundos para algo novo aparecer. Sem token, o
  GitHub limita as consultas por hora; se o limite bater, o painel
  avisa na tela e mantém o último dado bom.
- **Replay** vem do arquivo de eventos da rodada,
  `eventos/rodada-NNN.json`. É a história gravada da rodada: quem fez
  o quê, em que ordem, com qual resultado. Dá para reproduzir,
  pausar, avançar evento a evento e mudar a velocidade, no ritmo de
  uma apresentação.

A tela rotula cada parte, para ninguém confundir o que está
acontecendo agora com história gravada ou com o GitHub.

### Como a esteira grava as próximas rodadas

Ao fim de cada rodada, a esteira grava `eventos/rodada-NNN.json` com
os eventos verdadeiros da rodada e o arquivo entra no mesmo pull
request do código. Assim o replay nasce junto com a entrega, sem
trabalho manual depois. O formato do JSON, campo a campo, está em
[painel/README.md](painel/README.md), junto com o passo a passo
completo do painel.

## Escrita por ponto único, releitura e marca de origem

Toda escrita da esteira, evento, BDD, relatório e status, passa por
`scripts/escrita.js`: esquema fechado validado antes de escrever,
marca de origem obrigatória de quem criou, agente ou humano, e
releitura da fonte conferindo o conteúdo antes de declarar sucesso.
A marca vira a métrica IA contra humano de cada relatório, calculada
de registro real por `scripts/medir-origem.js`. Contrato completo,
destinos futuros documentados e prova em
[docs/escrita-ponto-unico.md](docs/escrita-ponto-unico.md).
