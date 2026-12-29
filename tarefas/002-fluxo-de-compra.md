# Tarefa 002 - Fluxo de compra no Sauce Demo

- Origem: segunda rodada do piloto Orquestrador Nexus
- Plataforma alvo: Sauce Demo, https://www.saucedemo.com
- Ambiente: produção pública de treino, sem servidor local
- Branch de trabalho: tarefa/002-fluxo-de-compra
- Pré-condição: login com standard_user, reaproveitando a rodada 001

## BDD aprovado pelo Marco em 29/12/2026 às 19:15

```gherkin
# language: pt

Funcionalidade: Fluxo de compra no Sauce Demo
  Como cliente da loja
  Quero comprar um produto
  Para receber meu pedido

  Contexto:
    Dado que estou logado como "standard_user"
    E estou na página de produtos

  @sucesso
  Cenário: Adicionar produto ao carrinho
    Quando adiciono a mochila ao carrinho
    Então o contador do carrinho mostra 1 item
    E o carrinho contém a mochila com o preço dela

  @sucesso
  Cenário: Remover produto do carrinho
    Dado que adicionei a mochila ao carrinho
    Quando removo a mochila do carrinho
    Então o contador do carrinho some
    E o carrinho fica vazio

  @sucesso
  Cenário: Finalizar compra com sucesso
    Dado que adicionei a mochila ao carrinho
    Quando vou para o checkout
    E informo nome, sobrenome e CEP
    E confirmo a compra
    Então devo ver a mensagem de pedido concluído
    E o total confere com o preço do produto mais o imposto

  @falha
  Cenário: Checkout sem informar o nome
    Dado que adicionei a mochila ao carrinho
    Quando vou para o checkout
    E tento continuar sem informar o nome
    Então devo ver a mensagem pedindo o nome
    E não devo avançar para a revisão do pedido

  @sucesso
  Cenário: Cancelar o checkout volta para o carrinho
    Dado que adicionei a mochila ao carrinho
    Quando vou para o checkout
    E cancelo o checkout
    Então volto para a página do carrinho
    E a mochila continua no carrinho
```

## Riscos levantados

- Estado vaza entre cenários se o carrinho não for limpo: cada teste
  monta o próprio estado, login e carrinho, sem depender do anterior.
- Total da compra precisa ser conferido pelo valor, produto mais
  imposto, não só pela tela de sucesso. Se o preço mudar e o teste
  continuar verde, ele não prova nada.
- Mensagem de erro do checkout conferida pelo texto exato lido na
  tela real.
- Sucesso da compra provado pela mensagem de conclusão e pelo
  carrinho esvaziado depois, não só pela URL.
- Seletores de produto variam por item: mapear na tela real o
  botão da mochila, o contador e os campos do checkout.

## Regras do harness

- Seletores mapeados na tela real via MCP, nunca chute
- Asserção valida comportamento, não só carregamento
- Sem sleep fixo, esperar a condição
- Dados de teste isolados, teste roda sozinho
- Nenhuma asserção enfraquecida para fazer o teste passar
- Segredo fora do código

## Entrega esperada

- Pull request com o teste em Playwright e a evidência da execução
- Resultado da suíte, passou, falhou, onde
- Prova da asserção quebrando a regra de propósito
- Dúvidas encontradas, listadas, sem inventar regra de negócio
