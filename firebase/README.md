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
