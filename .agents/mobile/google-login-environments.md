# Configurar login Google por ambiente

Este guia orienta a configuração de OAuth para development, preview e production. Os IDs OAuth
são públicos e podem ser incluídos no app; `client_secret`, chaves de assinatura e credenciais
privadas nunca podem ser incluídos no app ou neste documento.

## Identificadores do Giro

O `apps/mobile/app.config.ts` deriva o package Android e o Bundle ID iOS da variável
`APP_BUNDLE_IDENTIFIER_BASE` (padrão `com.pitstoplabs.giroapp`):

| EAS profile | Ambiente | Package Android / Bundle ID iOS |
|---|---|---|
| `development` e `development-simulator` | `development` | `com.pitstoplabs.giroapp.dev` |
| `preview` | `preview` | `com.pitstoplabs.giroapp.preview` |
| `production` | `production` | `com.pitstoplabs.giroapp` |

Se `APP_BUNDLE_IDENTIFIER_BASE` for alterado, recalcule esses três identificadores e atualize
os clientes OAuth correspondentes antes do próximo build.

## 1. Criar os clientes no Google Auth Platform

Use o projeto Google Cloud escolhido para o ambiente. É possível registrar nele clientes para
mais de um ambiente; mantenha anotado a qual ambiente pertence cada cliente.

1. Configure Branding e Audience. Enquanto a audiência estiver em modo de teste, adicione como
   usuários de teste todas as contas Google usadas na validação.
2. Crie um cliente OAuth **Web** para obter o ID usado pelo app ao solicitar o ID token e pela
   API para validar esse token.
3. Crie um cliente OAuth **Android** para cada combinação de package e certificado de assinatura.
   O package vem da tabela acima. Obtenha o SHA-1 da credencial EAS que assina aquele build
   (development, preview ou production); não use o SHA-1 de outra credencial, nem baixe ou exponha
   a chave privada.
4. Crie um cliente OAuth **iOS** para cada Bundle ID da tabela acima. O cliente de development
   precisa corresponder a `com.pitstoplabs.giroapp.dev`, inclusive no build de Simulator.

Cada ID Android/iOS precisa corresponder ao identificador e à assinatura exatos do build que será
testado. Não reutilize um cliente nativo quando package, Bundle ID ou SHA-1 forem diferentes.

## 2. Configurar as variáveis do EAS

No projeto EAS `@pitstoplabs/giro`, abra **Environment variables** e cadastre, para cada ambiente,
os IDs públicos correspondentes:

| Nome | Conteúdo | Ambientes |
|---|---|---|
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | ID do cliente OAuth Web usado pelo app | `development`, `preview`, `production` |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | ID do cliente OAuth iOS daquele Bundle ID | `development`, `preview`, `production` |

Cadastre essas variáveis com visibilidade **Plain text**: são IDs públicos, não segredos. O perfil
`development-simulator` estende `development` e, portanto, usa as variáveis do ambiente EAS
`development`. Confira que os valores foram salvos no projeto EAS vinculado ao app e no ambiente
selecionado pelo profile; a lista de outro projeto não serve para o build.

Na máquina local, use as mesmas variáveis em `apps/mobile/.env` (arquivo não versionado) para
executar a configuração local. Não coloque `client_secret` em `.env` do mobile, `eas.json`,
`app.config.ts` ou no código.

## 3. Configurar a allowlist da API

No ambiente correspondente da API, defina `GOOGLE_OAUTH_CLIENT_IDS` com o ID Web aceito como
audience pelo verificador de ID tokens. A variável aceita vários IDs separados por vírgula:

```dotenv
GOOGLE_OAUTH_CLIENT_IDS=<WEB_CLIENT_ID_DEVELOPMENT>,<WEB_CLIENT_ID_PREVIEW>
```

Configure production somente com os IDs autorizados para a API de production. Não adicione o ID
do cliente Android como audience por conveniência: o app usa o ID Web para solicitar o ID token,
e a API valida o audience contra esta allowlist. Em desenvolvimento local, defina a variável em
`apps/api/.env`; em ambientes hospedados, use o gerenciador de variáveis do serviço da API.

## 4. Conferir URL da API e gerar o build

Cada profile também precisa apontar para a API daquele ambiente por `EXPO_PUBLIC_API_URL`. Os
valores dos perfis estão em `apps/mobile/eas.json`; substitua os placeholders de preview e
production pelos endereços reais antes de gerar esses builds. `localhost` só representa a máquina
de desenvolvimento nos alvos que compartilham sua rede local; em um aparelho físico, use um host
alcançável pelo aparelho.

Execute os comandos dentro de `apps/mobile`:

```bash
# Android development
eas build --platform android --profile development

# iOS Simulator development; não requer conta Apple Developer
eas build --platform ios --profile development-simulator

# builds internos para validação de preview
eas build --platform android --profile preview
eas build --platform ios --profile preview

# production: somente depois de configurar endpoints e credenciais de release
eas build --platform android --profile production
eas build --platform ios --profile production
```

Os valores `EXPO_PUBLIC_*` são incorporados ao app no build. Depois de alterar um ID OAuth, URL da
API ou configuração nativa, gere um novo build; uma atualização OTA não altera configuração
nativa nem valores já incorporados ao binário.

## 5. Validar cada ambiente

- Instale o artefato do profile correto e abra o app.
- Faça login com uma conta incluída nos usuários de teste do Google, enquanto a Audience estiver
  em modo de teste.
- Confirme que o app envia o ID token à API e recebe a sessão Giro; confirme também que a API
  aceita o audience daquele ambiente.
- Se o botão Google não aparecer, confira se os IDs Web e iOS foram carregados naquele build. Se a
  autenticação Google abrir mas a API rejeitar o token, confira `GOOGLE_OAUTH_CLIENT_IDS` na API.
- Antes de produção, configure Branding, Audience, endpoints e credenciais reais, e conclua os
  requisitos de verificação OAuth aplicáveis no Google.

Confira também as regras de segredos em [mobile/secrets.md](./secrets.md), as variáveis de API em
[api/secrets.md](../api/secrets.md) e os profiles em `apps/mobile/eas.json`.
