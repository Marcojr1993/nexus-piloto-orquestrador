# Contrato da tarefa

Toda tarefa que o orquestrador passa para o executor segue este formato.
Se a entrega não cumpre o contrato, o fluxo para e devolve com o motivo.

## Cabeçalho

- ID da tarefa e origem, card, demanda ou ideia
- Plataforma alvo e ambiente
- Branch de trabalho

## BDD aprovado

Cenários em Gherkin, já aprovados pelo Marco. O executor não muda
cenário sem devolver a tarefa.

## Riscos levantados

O que pode quebrar, o que o cenário precisa provar, onde a regra é
sensível.

## Regras do harness

- Seletores mapeados na tela real via MCP, nunca chute
- Asserção valida comportamento, não só carregamento
- Sem sleep fixo, esperar a condição
- Dados de teste isolados, teste roda sozinho
- Nenhuma asserção enfraquecida para fazer o teste passar
- Segredo fora do código

## Entrega esperada

- Pull request com o teste e a evidência da execução
- Resultado da suíte, passou, falhou, onde
- Dúvidas encontradas, listadas, sem inventar regra de negócio
