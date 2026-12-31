# Relatórios de evidência das rodadas

Um resumo por rodada, sempre no mesmo formato, para gestor ler em
30 segundos e para o fiscal de efetividade conferir se a rodada
provou alguma coisa. Número só entra se foi medido ou registrado;
dado que não existe aparece como **não registrado**, nunca estimado.

## Formato padrão

Cada `relatorios/rodada-NNN.md` tem, nesta ordem:

1. **Resumo de 30 segundos**: tarefa, resultado, cenários, tempo de
   execução, CI, PR e estado final.
2. **Prova**: commits de código e evidência, link do CI, prova da
   asserção e screenshots.
3. **Tempo por etapa**: tabela gerada de `eventos/rodada-NNN.json`
   com `node scripts/medir-etapas.js eventos/rodada-NNN.json --markdown`.
   Etapa sem horário registrado fica como não registrado.
4. **Origem, IA contra humano**: tabela gerada de
   `eventos/rodada-NNN.json` com
   `node scripts/medir-origem.js eventos/rodada-NNN.json --markdown`.
   Toda escrita da esteira leva marca de origem; artefato sem
   autoria registrada fica como não registrado, fora da proporção.
5. **Leitura do fiscal**: o que a rodada provou, o que não provou e
   o que falta registrar na próxima.

## Como as próximas rodadas registram tempo sozinhas

Ao concluir cada etapa, a esteira registra o evento com horário real:

    node scripts/registrar-evento.js --rodada 003 --agente executor \
      --etapa Execução --status sucesso --animacao digitar \
      --fala "Suíte verde." --entrega fiscal \
      --inicio 2026-12-30T19:15:00-03:00

O fim é o instante da chamada; com `--inicio`, a duração da etapa é
medida e gravada no evento. Sem `--inicio`, nenhum número é
inventado. O painel mostra a mesma tabela de tempo por etapa a
partir do arquivo de eventos.
