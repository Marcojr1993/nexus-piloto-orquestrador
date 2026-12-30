# Painel da sala de controle

Painel standalone do Piloto Orquestrador Nexus: uma base espacial em
pixel art com a party de agentes trabalhando, replay das rodadas e o
estado do GitHub ao vivo do lado. HTML, CSS e JavaScript puros, sem
framework, sem CDN e sem dependência externa. Tudo desenhado em
código, nenhum sprite copiado de jogo algum.

## Como rodar no desktop, em um comando

Pré-requisito: Node 20 ou mais novo, o mesmo dos testes.

    npm run painel

Depois abra no navegador:

    http://localhost:4173/painel/

O servidor é Node puro, sem dependência, e serve a raiz do projeto.
Isso importa: a página fica em `/painel/` e lê os eventos de
`../eventos/rodada-001.json` e `../eventos/rodada-002.json`. Para
encerrar, Ctrl+C no terminal.

Se abrir o `painel/index.html` direto pelo arquivo, sem servidor, o
navegador bloqueia a leitura do JSON. Nesse caso o painel usa uma
cópia embutida de reserva e avisa na tela que é cópia embutida, para
a cena nunca quebrar. O caminho principal é sempre o arquivo JSON.

## Como publicar no GitHub Pages, para mostrar ao gestor

O painel já está pronto para o GitHub Pages porque usa caminho
relativo: servindo a raiz do repositório, a página fica em `/painel/`
e o `../eventos/rodada-NNN.json` continua funcionando.

Ativar o Pages é uma configuração manual única no GitHub, feita uma
vez só por quem tem acesso ao repositório:

1. No GitHub, abra o repositório e vá em Settings.
2. No menu lateral, abra Pages.
3. Em Source, escolha Deploy from a branch.
4. Branch: `main`, pasta: `/ (root)`. Salve.
5. Aguarde um ou dois minutos e abra a URL esperada:

    https://marcojr1993.github.io/nexus-piloto-orquestrador/painel/

Depois disso, cada merge na `main` atualiza o painel publicado
sozinho, incluindo os arquivos novos em `eventos/`.

## O que é replay e o que é tempo real

São duas fontes diferentes, e a tela rotula cada uma:

- **Replay** vem do arquivo de eventos da rodada,
  `eventos/rodada-NNN.json`. É a história gravada do que aconteceu:
  quem fez o quê, em que ordem, com qual fala e qual resultado. Serve
  para apresentar a rodada ao gestor, no ritmo da apresentação, com
  reproduzir, pausar, próximo evento, reiniciar e velocidade.
- **Tempo real** vem da API pública do GitHub, consultada a cada 15
  segundos, sem token: pull requests abertos, último commit da `main`
  e execuções recentes do CI, sempre com link para o GitHub. A
  consulta usa cache ETag: quando nada mudou, o GitHub responde 304
  e essa resposta não conta no limite de consultas sem token. Com a
  aba oculta, a consulta pausa e a tela avisa; a contagem para a
  próxima consulta fica visível no cartão do GitHub.

Limite honesto do tempo real: é polling, não é instantâneo. O painel
pergunta ao GitHub a cada 15 segundos, então um PR novo pode levar
até 15 segundos para aparecer. Sem token, o GitHub limita as
consultas por hora por endereço IP. Se o limite bater ou a rede
falhar, o painel mostra o aviso na tela, mantém o último dado bom com
o horário da última consulta e a cena continua funcionando. Tem um
botão Atualizar agora para consultar na hora.

## Interação com os bonecos

Passe o mouse, toque ou navegue pelo teclado até um agente na lista
Party da esteira para ver o cartão dele: o que está fazendo agora, o
que está pensando, a última entrega e o estado em texto. Clique ou
toque fixa o cartão e destaca o boneco; Esc ou clique fora fecha. O
conteúdo acompanha o evento atual do replay, porque nasce do arquivo
de eventos, não de texto inventado na hora. A animação é a
representação do replay registrado; tempo real de verdade é só o
cartão do GitHub ao vivo.

## Como a esteira grava as próximas rodadas

Ao fim de cada rodada, a esteira grava um arquivo novo em
`eventos/rodada-NNN.json`, com NNN sendo o número da rodada com três
dígitos, por exemplo `eventos/rodada-003.json`. O arquivo entra no
mesmo pull request da rodada, então o replay nasce junto com o
código e com as evidências. Para a rodada nova aparecer no seletor,
adicione uma opção no `painel/index.html` com o número dela.

### Formato do JSON, campo a campo

Raiz do arquivo:

- `rodada`: número da rodada como texto, por exemplo `"003"`.
- `titulo`: nome curto da rodada, aparece no topo da cena.
- `tarefa`: o que a rodada automatizou, em uma frase.
- `data`: data da rodada no formato `AAAA-MM-DD`.
- `resultado`: objeto com o desfecho, mostrado no cartão final.
  - `estado`: texto curto, por exemplo `"Concluída, merge feito"` ou
    `"Aguardando aprovação do Marco, sem merge"`. Se contiver
    "aguardando", o cartão final fica dourado e o Marco acena no
    portão.
  - `cenarios`: por exemplo `"9 de 9 verdes"`.
  - `tempo`: por exemplo `"14,2s de execução"`.
  - `ci`: por exemplo `"Verde em 38s"`.
  - `detalhe`: uma ou duas frases com o número que importa.
  - `link`: URL do pull request no GitHub, opcional.
- `agentes`: lista da party, cada item com `id`, `nome` e `classe`.
  Os ids válidos são `nexus`, `leitor`, `construtor`, `revisor`,
  `executor`, `fiscal`, `diagnostico` e `marco`.
- `eventos`: lista na ordem em que aconteceram. Cada evento tem:
  - `ordem`: número sequencial começando em 1.
  - `horario`: horário real quando houver, por exemplo `"19:16"`, ou
    a data `"29/12/2026"` quando só a data é conhecida. Nunca invente
    horário.
  - `agente`: id de quem age neste evento.
  - `etapa`: nome curto da etapa, entra na linha do tempo.
  - `status`: `trabalhando`, `sucesso`, `aprovado`, `aguardando` ou
    `atencao`. Muda a cor do selo do agente.
  - `animacao`: o que o personagem faz: `pensar`, `digitar`,
    `apontar`, `carregar`, `comemorar`, `dormir` ou `acenar`.
  - `destino`: `estacao` para agir na própria máquina, ou o id de um
    colega para andar até ele.
  - `fala`: o texto da caixa de diálogo, em português, com o fato
    verdadeiro da rodada. Número só entra se foi medido.
  - `entrega`: id de quem recebe o pacote de dados ao fim do evento,
    ou `null`. O personagem carrega o pacote luminoso até o colega.
  - `link`: URL opcional no GitHub, aparece no feed do evento.
  - `metricas`: objeto opcional com `cenarios`, `tempo`, `ci` e
    `estado`, para atualizar os cartões do topo neste evento.
  - `inicio` e `fim`: instantes ISO opcionais da etapa. Com os dois,
    o painel e o relatório mostram a duração exata da etapa. Sem
    eles, só há medida quando dois eventos têm `horario` em HH:MM,
    e aí o número é o segmento entre eles, rotulado como segmento.
    Etapa sem horário aparece como não registrado, nunca estimado.
    Para registrar com horário real automático, use
    `node scripts/registrar-evento.js` e confira com
    `node scripts/medir-etapas.js eventos/rodada-NNN.json`.

Exemplo curto, um evento só:

    {
      "rodada": "003",
      "titulo": "Exemplo de rodada",
      "tarefa": "Automatizar um fluxo novo",
      "data": "2026-12-30",
      "resultado": {
        "estado": "Aguardando aprovação do Marco, sem merge",
        "cenarios": "5 de 5 verdes",
        "tempo": "10,0s de execução",
        "ci": "Verde",
        "detalhe": "Resumo curto com o número medido.",
        "link": "https://github.com/Marcojr1993/nexus-piloto-orquestrador/pull/3"
      },
      "agentes": [
        { "id": "executor", "nome": "Executor", "classe": "Navegador" }
      ],
      "eventos": [
        {
          "ordem": 1,
          "horario": "10:00",
          "agente": "executor",
          "etapa": "Execução",
          "status": "sucesso",
          "animacao": "digitar",
          "destino": "estacao",
          "fala": "Suíte verde, evidências geradas.",
          "entrega": "fiscal",
          "metricas": { "cenarios": "5 de 5 verdes", "tempo": "10,0s" }
        }
      ]
    }

## Arquivos

- `painel/index.html`: estrutura da página.
- `painel/estilo.css`: visual, responsivo para desktop e celular,
  respeitando `prefers-reduced-motion`.
- `painel/painel.js`: cena em canvas, personagens, replay e consulta
  ao GitHub. A cópia embutida de reserva fica no fim do arquivo.
- `eventos/rodada-NNN.json`: replay de cada rodada, fora da pasta do
  painel, gravado pela esteira.
- `scripts/servir-painel.js`: servidor local sem dependência.
- `scripts/registrar-evento.js`: registra evento com horário real.
- `scripts/medir-etapas.js`: tempo por etapa a partir dos eventos.
- `relatorios/rodada-NNN.md`: relatório de evidência padronizado.
