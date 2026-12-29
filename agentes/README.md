# Agentes da esteira

Cada agente tem um papel, uma entrada e uma saída em formato fixo.
O próximo valida a entrega antes de começar. Se não cumpre o
contrato, devolve com o motivo, não segue adivinhando.

1. **Leitor de card**: recebe a demanda, entrega BDD, mapeamento
   funcional e de sessão, e riscos levantados.
2. **Construtor Playwright**: recebe o BDD aprovado, entrega o
   teste escrito com seletores reais mapeados via MCP.
3. **Revisor**: recebe o teste, entrega o checklist conferido item
   a item, com evidência de cada item.
4. **Executor**: recebe o teste revisado, entrega o resultado da
   execução com evidências, vídeo, print e relatório.
5. **Fiscal de efetividade**: recebe o resultado, entrega o veredito
   se o teste prova o que promete ou se passaria quebrado.
6. **Diagnóstico**: recebe a falha, entrega a classificação, defeito
   de produto, teste frágil ou ambiente, e a proposta de card.

Pontos humanos do Marco: aprovação do BDD antes de virar código e
aprovação do diagnóstico antes de virar defeito.
