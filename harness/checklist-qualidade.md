# Checklist de Qualidade do Marco

A pergunta central de toda revisão: **esse teste passaria mesmo se estivesse quebrado?**

Se a resposta for sim, o teste não prova nada. Verde não é qualidade. Verde com asserção forte é.

## Asserção

- [ ] A asserção valida o comportamento, ou só que a tela carregou?
- [ ] O que está sendo conferido já era verdade antes da ação? Se sim, não prova a ação. Conferir o estado depois da mudança, texto, atributo ou valor novo.
- [ ] Retorno 200 conta como sucesso sozinho? Validar o conteúdo da resposta, não só o status. Página de bloqueio também retorna 200.
- [ ] A mensagem de erro conferida é a mensagem certa, ou qualquer erro passaria?
- [ ] Se eu quebrasse a regra de propósito, esse teste falharia? Testar a asserção quebrando a regra uma vez.

## Independência

- [ ] O teste roda sozinho, sem depender do teste anterior ter aberto a tela ou criado o dado?
- [ ] O estado inicial é montado no beforeEach, não herdado do teste vizinho?
- [ ] Os dados de teste são isolados, ou um teste suja o dado do outro?

## Cobertura

- [ ] Tem cenário negativo, ou só o caminho feliz? E-mail inválido, senha errada, campo vazio, sem permissão.
- [ ] Os cenários de risco do card estão cobertos, ou só os óbvios?
- [ ] O limite foi testado: valor mínimo, máximo, um a mais, um a menos?

## Seletores e estabilidade

- [ ] O seletor é estável, accessibility id, papel, texto, ou é classe e posição que quebram no primeiro redesign?
- [ ] Tem sleep fixo esperando a tela? Trocar por espera da condição.
- [ ] O elemento foi mapeado na tela real, ou foi chute?

## Evidência

- [ ] A evidência mostra o resultado, ou só o caminho? Print do relatório, tempo de resposta, throughput, percentual de erro.
- [ ] Quem lê a evidência consegue reproduzir? Passo a passo, dado usado, ambiente.
- [ ] O relatório está onde o time olha, Xray, Allure, pipeline, ou só na minha máquina?

## Reprodutibilidade

- [ ] Quem clonar o repositório instala as mesmas versões? package-lock.json versionado.
- [ ] O README explica como rodar, sem depender de mim?
- [ ] Segredo fora do código, no cofre. Nada de senha commitada.

## Revisão de agente, a mesma régua

- [ ] O agente revisor conferiu item a item com evidência, ou só aprovou porque estava bem escrito?
- [ ] Nenhuma asserção foi enfraquecida pra fazer o teste passar.
- [ ] O que chegou pra minha aprovação mostra o que foi conferido e onde houve dúvida?

---

Padrão inspirado nas correções do professor Fabio Araujo na EBAC, módulos 16, 17 e 18, todos 100/100 em 29/12/2026, e no contrato da esteira de agentes do piloto de qualidade com IA.
