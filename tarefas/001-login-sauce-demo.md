# Tarefa 001 - Login no Sauce Demo

- Origem: primeira rodada do piloto Orquestrador Nexus
- Plataforma alvo: Sauce Demo, https://www.saucedemo.com
- Ambiente: produção pública de treino, sem servidor local
- Branch de trabalho: tarefa/001-login

## BDD aprovado

```gherkin
# language: pt

Funcionalidade: Login no Sauce Demo
  Como cliente da loja
  Quero fazer login na minha conta
  Para acessar o catálogo de produtos

  Contexto:
    Dado que estou na página de login do Sauce Demo

  @sucesso
  Cenário: Login com sucesso
    Quando informo o usuário "standard_user" e a senha "secret_sauce"
    E clico no botão de login
    Então devo ver a página de produtos

  @falha
  Cenário: Login com usuário bloqueado
    Quando informo o usuário "locked_out_user" e a senha "secret_sauce"
    E clico no botão de login
    Então devo ver a mensagem de usuário bloqueado

  @falha
  Cenário: Login com senha inválida
    Quando informo o usuário "standard_user" e a senha "senha_errada"
    E clico no botão de login
    Então devo ver a mensagem de usuário e senha não conferem

  @falha
  Cenário: Login com campos vazios
    Quando clico no botão de login sem preencher os campos
    Então devo ver a mensagem pedindo para informar o usuário
```

## Riscos levantados

- Asserção de sucesso precisa provar que entrou, título da página de
  produtos ou lista de itens, não só que a URL mudou.
- Mensagens de erro conferidas pelo texto, cada cenário a sua, para um
  erro não passar pelo outro.
- Usuário bloqueado é regra de negócio, o teste precisa falhar se um
  dia ele conseguir entrar.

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
- Dúvidas encontradas, listadas, sem inventar regra de negócio
