# Canal ao vivo — etapa 1: projeto e regras

Plano completo em `../plano-painel-ao-vivo.md`. Esta pasta guarda as regras
de segurança do Realtime Database, o estado inicial honesto (nenhuma rodada
ao vivo) e os testes das regras contra o emulador local.

## Estrutura de dados

Dois nós, nada além disso. Qualquer outro caminho é negado por padrão.

- `piloto/estado` — fotografia atual: `versao`, `atualizadoEm`, `rodada`
  (ausente quando não há rodada) e `agentes`, um objeto por boneco com
  `estado`, `fazendo`, `pensando` opcional e `atualizadoEm`.
- `piloto/eventos/<rodadaId>/<eventoId>` — trilha append-only. Evento
  gravado não pode ser alterado nem apagado, nem pelo emissor.

Leitura pública só nesses dois nós. Escrita só de identidade autenticada
com a claim `emissor: true`. As regras também validam o esquema do evento:
agente, tipo, estado e emissor em listas fechadas, textos com limite de
tamanho, `link` só `https://`, campo fora do esquema é negado.

Detalhe do Realtime Database: campo com `null` não existe no banco, ele é
apagado na escrita. Por isso `pensando`, `entregaPara`, `resultado`, `link`
e `rodada` são opcionais nas regras: ausente significa nulo.

## Testar as regras localmente

Pré-requisitos: Node 20+ e Java 25+ com o firebase-tools atual no PATH (o emulador do Realtime
Database é um jar).

```bash
cd firebase
npm ci
npm test
```

O teste sobe o emulador, prova leitura pública passando, escrita pública
negada, autenticado sem claim negado, evento fora do esquema negado e
evento gravado imutável, e derruba o emulador.

## Passo do Marco: criar o projeto (uma vez, na conta dele)

Feito no celular ou no PC, logado na conta Google dele. Sem cartão, plano
Spark gratuito. Nenhuma senha ou chave vem pelo chat.

1. Abrir https://console.firebase.google.com e tocar em **Criar um projeto**.
2. Nome do projeto: `nexus-piloto-orquestrador`. Pode desativar o Google
   Analytics, não precisamos dele.
3. No menu do projeto: **Criação → Realtime Database → Criar banco de dados**.
4. Local: **Estados Unidos (us-central1)**. É o mais perto do Rio entre as
   opções do Realtime Database.
5. Modo de início: **modo bloqueado**. As regras de verdade entram no passo
   seguinte, nada fica aberto no caminho.
6. Na aba **Regras** do banco, apagar o conteúdo, colar o conteúdo de
   `database.rules.json` desta pasta e publicar.
7. Na aba **Dados**, usar **Importar JSON** com `estado-inicial.json` para a
   sala nascer em repouso honesto, sem rodada fingida.
8. Em **Configurações do projeto → Seus apps**, adicionar um app **Web**
   com o apelido `painel-piloto`. O console mostra a configuração web.

O que o Marco passa de volta: só a **URL do banco**
(`https://nexus-piloto-orquestrador-default-rtdb.firebaseio.com` ou a que o
console mostrar) e a **configuração web pública** do passo 8. Isso não é
segredo, é o endereço de leitura que o painel público vai carregar.

O que nunca vem pelo chat nem entra no repositório: chave de conta de
serviço e qualquer credencial de escrita. Ela é gerada depois, na etapa do
emissor, e mora em variável de ambiente na máquina emissora e nos secrets
do GitHub Actions.

## Etapa 2: o emissor

`scripts/emissor.js` é o módulo, `scripts/esquema-evento.js` é a
validação fechada e `scripts/registrar-evento.js` é a chamada de
linha de comando. A mesma chamada grava o evento no arquivo JSON da
rodada e publica no Firebase: estado do agente e evento append-only
na mesma operação multi-caminho. Arquivo é a trilha oficial, canal é
o espelho ao vivo. Se o canal cair, o arquivo guarda tudo, o comando
sai com erro avisando a divergência e a rodada não para.

Evento inválido não chega nem ao arquivo: campo fora do esquema,
agente desconhecido, tipo ou estado inválido, texto acima do limite,
link que não é https público e padrão de segredo no texto são
rejeitados antes de gravar ou publicar. As regras do banco repetem a
validação do outro lado.

Heartbeat a cada 15 segundos renova o sinal do agente atual no
estado, sem virar evento na trilha. Se o processo do emissor morrer
sem fechar, o `onDisconnect` marca o agente como `desconectado` com
o último sinal real preservado em `atualizadoEm`: o painel mostra
"sem sinal desde", nunca trabalho fingido. Fechamento limpo cancela
o `onDisconnect`.

### Autenticação do emissor: caminho escolhido e alternativa

Escolhido: **conta de serviço assinando token customizado** com a
claim `emissor: true`. O emissor assina o token localmente com a
chave da conta de serviço e entra como identidade autenticada comum,
então as regras de segurança valem de verdade, inclusive contra o
próprio emissor. Escrever direto com Admin SDK foi descartado de
propósito: ele passa por cima das regras e a prova "escrita só do
emissor" deixaria de existir.

Alternativa comparada: **usuário dedicado** (e-mail e senha) com a
claim aplicada uma vez via Admin SDK. Funciona e é o caminho usado
nos testes de emulador, mas no banco real exige habilitar login por
e-mail/senha no projeto, guardar uma senha de uso contínuo e ainda
precisa da conta de serviço uma vez para aplicar a claim. Mais
peças, mesmo resultado. Fica como plano B documentado, sem enfraquecer
regra nenhuma: nos dois caminhos quem escreve é identidade com claim
e as regras decidem.

### Passo do Marco: criar a conta de serviço (uma vez, no console)

Sem cartão, sem plano pago. A chave nunca vem pelo chat e nunca
entra no repositório.

1. Abrir https://console.firebase.google.com/project/nexus-piloto-orquestrador/settings/serviceaccounts/adminsdk
2. Clicar em **Gerar nova chave privada** e confirmar. O navegador
   baixa um arquivo JSON da conta de serviço.
3. Guardar esse arquivo fora do repositório, por exemplo em
   `C:\Users\<usuario>\.nexus\firebase-conta-servico.json` no PC, e
   apontar a variável de ambiente para ele:

   ```powershell
   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\Users\<usuario>\.nexus\firebase-conta-servico.json"
   $env:FIREBASE_API_KEY = "<apiKey do app Web painel-piloto>"
   ```

   A `apiKey` é a configuração web pública já capturada na etapa 1,
   em Configurações do projeto → Seus apps → painel-piloto. Ela não
   é segredo. Segredo é só o arquivo da conta de serviço.
4. Para o CI emitir na etapa 4, o mesmo JSON entra depois como
   secret `FIREBASE_SERVICE_ACCOUNT_JSON` nos secrets do GitHub
   Actions, colado pelo Marco na tela de secrets do repositório.
   Nunca no YAML, nunca no chat.

### Emitir um evento de exemplo

```bash
node scripts/registrar-evento.js --rodada 003 --agente executor \
  --etapa Execução --tipo etapa.iniciada --estado trabalhando \
  --fazendo "Rodando a suíte da rodada." \
  --pensando "Total conferido centavo a centavo." --emissor nexus
```

Sem credencial configurada, o comando grava o arquivo, avisa que a
publicação falhou e sai com código 2. Com `--sem-firebase`, grava só
o arquivo de forma explícita, para trabalhar offline. Com
`--manter-vivo 60`, mantém heartbeat e `onDisconnect` armados por 60
segundos, para prova: matar o processo nesse intervalo marca o
agente como desconectado no banco.

### Testar emissor e regras localmente

Pré-requisitos: Node 20+, Java 25+ no PATH e `npm ci` na raiz do
repositório (o SDK cliente do Firebase é dependência do emissor) e
nesta pasta (emuladores).

```bash
cd firebase
npm ci
npm test
```

Sobe os emuladores de Database e Auth, roda os testes de regras da
etapa 1 e os do emissor: evento válido publica estado e trilha com
arquivo e banco contando a mesma história, seq sem repetir, inválido
rejeitado antes de gravar, heartbeat renovando o sinal e processo
morto com SIGKILL virando `desconectado` no banco. O script limpa as
variáveis de proxy do ambiente porque proxy intercepta o websocket
local do emulador e a conexão trava.
