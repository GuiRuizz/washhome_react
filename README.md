# Wash Home (cliente web)

Versão web do app cliente Wash Home: port do `../washhome_flutter` para
**TanStack Start** (React 19 + TanStack Router + TanStack Query + Tailwind v4),
consumindo a API Go do `../washhome_go` com **PostgreSQL**.

```text
navegador ──► TanStack Start (SSR + BFF /api/*) ──► washhome_go (/api/v1) ──► PostgreSQL
```

- O navegador nunca fala direto com o Go: chama `/api/<rota>` no próprio Start, que
  repassa para `API_URL/<rota>` (`src/routes/api/$.ts`).
- Os tokens JWT/refresh ficam em **cookies httpOnly** (`wh_at`, `wh_rt`). O refresh
  acontece no servidor quando o Go responde 401; refreshes simultâneos do mesmo token
  são deduplicados, porque o Go rotaciona (e revoga) o refresh token a cada uso.
- A sessão é resolvida no `beforeLoad` da raiz (`src/server/session.ts`), então os
  redirecionamentos de login funcionam já no SSR.

## Rodando localmente

Requisitos: Node 22+, Go 1.27+, Docker.

```bash
# 1. Postgres (porta 5440 do host por padrão; mude com POSTGRES_PORT)
cd ../washhome_go
docker compose up -d

# 2. API Go apontando para o Postgres
DB_DRIVER=postgres \
DATABASE_URL="postgres://washhome:washhome@localhost:5440/washhome?sslmode=disable" \
go run ./cmd/api            # porta 8080 por padrão (PORT=...)

# 3. Web
cd ../washhome_react
cp .env.example .env        # ajuste API_URL se o Go não estiver na 8080
npm install
npm run dev                 # http://localhost:3000
```

Contas de demonstração (seed do Go, senha `123456`):

| Conta                   | Papel    | Área                                                     |
| ----------------------- | -------- | -------------------------------------------------------- |
| `demo@washhome.com`     | cliente  | `/home`: pedidos, veículos, endereços                    |
| `provider@washhome.com` | Washer   | `/washer`: aceitar e avançar serviços, ganhos, localização |
| `admin@washhome.com`    | admin    | `/admin`: pedidos e faturamento por período, ranking     |

### Login com Google (só clientes)

1. No Google Cloud Console, crie um client OAuth do tipo **Aplicativo da Web** e adicione
   `http://localhost:3000` (e o domínio de produção) em **Origens JavaScript autorizadas**.
2. Use o mesmo Client ID nos dois lados: `VITE_GOOGLE_CLIENT_ID` no `.env` daqui e
   `GOOGLE_CLIENT_IDS` no `washhome_go`.

Sem `VITE_GOOGLE_CLIENT_ID` o botão não aparece. A API recusa o Google para contas de
Washer ou admin (e para cadastro como Washer): esses papéis entram com e-mail e senha.

Cada papel só acessa a própria área (mais `/profile` e `/info`); o resto redireciona
para a home do papel (`canAccess`/`homeFor` em `src/lib/models.ts`). No cadastro, a
opção "Quero ser Washer" cria a conta como prestador.

## Scripts

| Comando             | O que faz                                               |
| ------------------- | ------------------------------------------------------- |
| `npm run dev`       | Dev server com SSR e HMR                                |
| `npm run build`     | Build de produção em `.output/` (ou `.vercel/`, na Vercel) |
| `npm run build:flutter` | Gera o carro 3D usado pelo app em `../washhome_flutter/assets/service_car` |
| `npm start`         | Serve o build com Node (lê o `.env`)                    |
| `npm run typecheck` | Gera os textos do Paraglide e roda `tsc --noEmit`       |

## Idiomas

O site está em português e inglês, com as mesmas URLs. Na primeira visita vale o
idioma do navegador; a escolha feita no seletor fica no cookie `wh_lang`, que o
servidor lê para já renderizar no idioma certo e pedir o mesmo idioma à API.

- Os textos ficam em `messages/pt-BR.json` e `messages/en.json`. O
  [Paraglide](https://paraglidejs.com) gera `src/paraglide` (fora do Git) no `npm run dev`,
  no `npm run build` e no `npm run typecheck`. As opções estão em `project.inlang/paraglide.config.ts`.
- Texto novo: crie a chave nos dois arquivos e use `m.chave()`. O `typecheck` falha se faltar o inglês.
- Leia o texto dentro de uma função ou de um getter. Em constante de módulo, o
  servidor guardaria o idioma do primeiro acesso.
- Datas e números seguem o idioma; cada preço aparece na moeda do país da lavagem.
- O preço vem pronto da API (`/catalog?country=` e `/orders/quote`); o site não calcula. Só o admin edita, em `/admin/pricing`.

## Deploy (Vercel)

1. Importe o repositório. A Vercel reconhece o TanStack Start e gera o servidor pelo Nitro.
2. Em **Environment Variables**, cadastre `API_URL` com o endereço da API, terminando em `/api/v1`.
3. Na API, coloque o endereço do site em `FRONTEND_URL` e `CORS_ORIGINS`.

## Estrutura

```text
src/
  lib/
    models.ts        entidades e enums (port de lib/core/domain/entities + DTOs do Go)
    format.ts        formatadores, máscaras e validadores (port de core/utils)
    api.ts           cliente HTTP do navegador (/api/*)
    i18n.ts          formatadores por idioma e textos salvos em português (cores, tags)
    queries.ts       queries e mutations do TanStack Query (equivale aos repositórios)
  server/
    backend.ts       chamadas ao Go, cookies de sessão e refresh (somente servidor)
    session.ts       server function que devolve o usuário logado
  components/
    ui.tsx           design system (port de core/widgets: botão, card, chip, dialog...)
    domain.tsx       card de pedido, timeline de status, card de serviço
    map*.tsx         mapas Leaflet/OpenStreetMap, carregados só no cliente
    service-car/     carrinho 3D (three.js) dos cards de serviço, carregado só no cliente
    vehicle-form.tsx, address-form.tsx
  routes/
    _auth/           login, cadastro e recuperação de senha
    _app/            área logada: home, booking (5 etapas), pedidos, tracking,
                     veículos, endereços, serviços, perfil, info
    api/$.ts         proxy BFF para a API Go
```

## Equivalência com o Flutter

| Flutter                                | Web                                        |
| -------------------------------------- | ------------------------------------------ |
| Splash + onboarding                    | painel lateral da tela de login            |
| `MainShell` (Início · Pedidos · Perfil) | sidebar no desktop, barra inferior no mobile |
| Booking em 5 etapas + cupom `BEMVINDO10` | `/booking` (+ `?repeat=<id>` para repetir) |
| Tracking (polling ~5 s)                | `/tracking/$orderId` com `refetchInterval` |
| Avaliação (estrelas + tags rápidas)    | diálogo em `/orders/$orderId`              |
| Tema e notificações locais             | `localStorage`, sem flash de tema no SSR   |
| Foto de perfil local                   | URL da foto (o Go aceita `photoUrl`)       |

Assim como no Flutter, o pedido é criado com a forma de pagamento escolhida, sem
fluxo de cobrança no cliente. Pix/cartão via Stripe (`/orders/:id/payment-intent`)
ainda não estão ligados na interface.
