<!-- origem: nexus (ia) -->
# Rodada 003 - Ordenação do catálogo, ensaio das melhorias

## Resumo de 30 segundos

- Tarefa: ordenação do catálogo no Sauce Demo, cinco cenários, mais
  ensaio das melhorias 1 a 4 da revisão dos agentes.
- BDD aprovado pelo Marco em 30/12/2026 às 23:14, hash dos blocos
  `a6e163bad469031d0ab7a4dd2069b91090293d00f9cb10986ceb22e430788f80`
  registrado como evento 1 antes de qualquer código.
- Produto: 5 de 5 cenários de ordenação verdes. Suíte completa
  24 de 24 em 23,6s locais, login, compra, escrita e ordenação.
- Estado final: **portão 2 aprovado pelo Marco** em 30/12/2026 às
  23:25, classificações do diagnóstico aprovadas e merge do PR #9
  autorizado, registrado como evento 10. Antes disso a rodada
  aguardou o portão, histórico preservado nos eventos 8 e 9 e nas
  seções abaixo, escritas com o portão ainda aberto.
- Prova ao vivo: **não aconteceu**. A chave do emissor está no PC do
  Marco fora do repositório e não neste ambiente. Eventos gravados
  só no arquivo oficial `eventos/rodada-003.json`, com `--sem-firebase`
  declarado em cada registro. Comando para emitir onde a chave está,
  no fim deste relatório.

## Produto, cenário a cenário

Seletores mapeados na tela real em 30/12/2026:
`product-sort-container` com opções az, za, lohi, hilo e rótulos
Name (A to Z), Name (Z to A), Price (low to high),
Price (high to low). Evidência do mapeamento em
`evidencias/rodada-003-mapeamento-catalogo.png` e do catálogo
ordenado em `evidencias/rodada-003-ordenado-menor-maior.png`.

1. Preço menor para maior: ordem crescente item a item em centavos,
   primeiro é o menor preço, último o maior, conjunto inalterado.
2. Preço maior para menor: ordem decrescente item a item, extremos
   conferidos, conjunto inalterado.
3. Nome Z a A: lista inteira igual ao inverso alfabético.
4. Voltar a A a Z: restaura a ordem registrada antes de ordenar.
5. Ordenação não altera o carrinho: contador continua 1, carrinho
   contém a mochila a $29.99 depois de ordenar.

## Ensaio, melhoria por melhoria

### 1. Revisor e fiscal em contexto limpo

Manifesto fechado em `evidencias/rodada-003-manifesto.json`, tarefa,
BDD e diff com hash. Revisor em sessão nova recebeu só tarefa,
manifesto e diff, com defeito de checklist plantado sem aviso:
`waitForTimeout(2000)` no spec. **Reprovou o diff apontando o sleep
fixo**, citando arquivo e trecho. Também apontou a senha pública de
treino no código, dado exibido na própria tela de login do Sauce
Demo e já usado nas rodadas 001 e 002; registrado como achado, não
escondido. Fiscal em sessão nova, só tarefa, spec e page object,
listou asserções provadas e não provadas e pediu a mutação de ordem.

### 2. Fiscal prova por mutação

Duas mutações. Expectativa invertida, forma literal do BDD: suíte
**falhou**, saída em `evidencias/rodada-003-fiscal-mutacao.txt`.
O fiscal de contexto limpo apontou que isso prova o outro helper e
pediu mutação mais forte, inverter a ação mantendo a expectativa:
ordenar maior para menor esperando crescente também **falhou**,
saída em `evidencias/rodada-003-fiscal-mutacao-acao.txt`. Restaurado,
passou nas duas. Asserção central de ordem provada de verdade.
Achados do fiscal registrados sem maquiagem: causa não provada em
cenário isolado, sem pré-condição de que a ordem inicial difere da
esperada, um ordenar que não faz nada pode passar isolado; conjunto
provado por nome, não por pareamento nome e preço; cenário do
carrinho prova invariante, não prova que reordenou. As demais
asserções não foram mutadas e ficam como não provadas por mutação.

### 3. Aprovação com hash caduca

`scripts/aprovacao.js` calcula o hash dos blocos Gherkin e verifica
contra o aprovado. Teste em `tests/escrita.spec.js`: tarefa real
bate com o hash aprovado; cópia com uma palavra alterada,
"menor para o menor", hash diverge e a verificação barra com
"aprovacao caducou". Verde nos dois sentidos.

### 4. Executor determinístico, origem máquina

`scripts/executar-suite.js` roda o Playwright, emite início e fim
com emissor máquina e registra origem máquina. Esquema estendido:
natureza máquina só para autor executor registradoPor máquina, com
teste negativo provando que construtor, nexus e marco não se
disfarçam de máquina e executor sem registradoPor máquina é
rejeitado. Regras do Firebase atualizadas no arquivo para aceitar
emissor máquina; republicar as regras no console é passo do Marco
antes de emitir para o banco real. Suíte completa rodada pelo
executor: 24 de 24 em 23,6s.

### 5. Diagnóstico às cegas

Três falhas plantadas, uma de cada classe, pacotes só com erro e
evidência, gabarito lacrado com hash
`89befc718343c188d2ceb8321f0502ef7ae8afa0ff80ccfc7bbbc2fe13358ece`
registrado em `evidencias/rodada-003-gabarito-lacrado.json` antes da
classificação. Diagnóstico classificou as três citando evidência,
confiança alta. Gabarito aberto depois: falha-1 seletor quebrado,
falha-2 defeito de produto simulado, falha-3 ambiente fora.
Classificações aguardando o portão 2 do Marco, nenhuma virou card.

### 6. Painel ao vivo

Não provado nesta rodada, declarado sem fingimento. Sem credencial
neste ambiente, nenhum evento foi publicado no banco real e o Marco
não viu boneco reagindo. A trilha oficial está no arquivo. Para
emitir onde a chave está, no PC do Marco, com
`GOOGLE_APPLICATION_CREDENTIALS` e `FIREBASE_API_KEY` no ambiente e
as regras republicadas com emissor máquina:

    node scripts/executar-suite.js --rodada 003

## Tempo por etapa

| Etapa | Agente | Horário | Tempo | Fonte da medida |
|---|---|---|---|---|
| Aprovação | marco | 23:14 | não registrado | horário registrado, sem evento anterior com horário para medir intervalo |
| Construção | construtor | 23:16 | 2min | segmento medido desde Aprovação (23:14) até esta etapa |
| Execução | executor | 23:16 | 0s | segmento medido desde Construção (23:16) até esta etapa |
| Execução | executor | 23:16 | 0s | segmento medido desde Execução (23:16) até esta etapa |
| Revisão | revisor | 23:16 | 0s | segmento medido desde Execução (23:16) até esta etapa |
| Execução | executor | 23:18 | 2min | segmento medido desde Revisão (23:16) até esta etapa |
| Execução | executor | 23:18 | 0s | segmento medido desde Execução (23:18) até esta etapa |
| Diagnóstico | diagnostico | 23:19 | 1min | segmento medido desde Execução (23:18) até esta etapa |
| Aprovação | marco | 23:19 | 0s | segmento medido desde Diagnóstico (23:19) até esta etapa |
| Aprovação | marco | 23:25 | 6min | segmento medido desde Aprovação (23:19) até esta etapa, espera real do portão 2 |

## Origem, IA, humano e máquina

Eventos da rodada: 10 no total, 3 de IA (30,0%), 3 do humano
(30,0%) e 4 de máquina (40,0%), medido por
`scripts/medir-origem.js` sobre `eventos/rodada-003.json` depois do
evento 10. Antes do portão 2 eram 9 eventos, 33,3% IA, 22,2% humano
e 44,4% máquina.

| Artefato | Origem | Fonte do registro |
|---|---|---|
| BDD da tarefa 003 | leitor (ia) | cabeçalho de origem da tarefa |
| Aprovação do BDD com hash a6e163ba | marco (humano) | evento 1 da rodada |
| Spec de ordenação e page object | construtor (ia) | evento de construção |
| Execução da suíte | executor (maquina) | eventos do executor determinístico |
| Relatório da rodada 003 | nexus (ia) | escrita pelo ponto único |

Artefatos: 5 no total, 3 de IA, 1 do humano, 1 de máquina e 0 sem
autoria registrada, fora da proporção.

## Leitura do fiscal

Provou: ordenação com asserção item a item que falha sob mutação,
revisor independente pegando defeito plantado, aprovação que caduca
com BDD alterado, executor máquina sem disfarce possível e
diagnóstico classificando três classes às cegas com evidência.
Não provou: painel ao vivo reagindo no celular, mutação das
asserções de conjunto, extremos e carrinho, e republicação das
regras com emissor máquina no console. Portão 2 aprovado pelo Marco
às 23:25, evento 10, merge do PR #9 autorizado por ele.
