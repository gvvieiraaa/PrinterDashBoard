# Auth real — implementação e próximos passos

Status: **código pronto, ambiente local não rodado ainda.**

## O que foi feito

Substituímos o placeholder em `apps/web/lib/auth.ts` (que retornava o primeiro user do DB) por autenticação real baseada em **bcrypt + JWT (jose) em cookie httpOnly**. Sem libs como NextAuth — fica explícito e casa com o estilo strict do projeto.

### Schema

`prisma/schema.prisma` — `User` ganhou:

- `passwordHash: String`
- `lastLoginAt: DateTime?`

> **Migration ainda não foi rodada.** Rodar `pnpm db:migrate:dev` cria a migration; ela vai exigir um valor inicial para `passwordHash` em users existentes (no dev é seed limpo, sem problema).

### Novos arquivos

- `apps/web/lib/auth/password.ts` — `hashPassword`, `verifyPassword` (bcrypt, 12 rounds)
- `apps/web/lib/auth/session.ts` — `signSession`, `verifySession`, `readSessionCookie`, `setSessionCookie`, `clearSessionCookie`. Cookie: `bf_session`, httpOnly, sameSite=lax, secure em prod. JWT HS256 via `jose` (Edge-compatível).
- `apps/web/app/api/auth/login/route.ts` — POST `{ email, password }`. Valida, atualiza `lastLoginAt`, grava `AuditLog` (`action: 'auth.login'`), seta cookie.
- `apps/web/app/api/auth/logout/route.ts` — POST. Grava `AuditLog` (`auth.logout`) e limpa cookie.
- `apps/web/app/login/page.tsx` + `apps/web/app/login/login-form.tsx` — tela de login. Página é Server Component que redireciona se já logado; form é Client Component com `useTransition`.
- `apps/web/middleware.ts` — protege todas as rotas exceto `/login`, `/api/auth/*`, `/api/connectors/*` e estáticos. Redireciona pra `/login?next=...` no browser; retorna 401 JSON em rotas `/api/*`. Middleware roda em Edge → só verifica JWT, não consulta DB.
- `apps/web/components/layout/logout-button.tsx` — botão no Topbar.

### Modificados

- `apps/web/lib/env.ts` — adiciona `AUTH_SECRET` (mín 32 chars) e `AUTH_SESSION_TTL_HOURS` (default 12).
- `apps/web/lib/auth.ts` — `getCurrentUser` agora lê do cookie de sessão; novos `requireUser`, `requireRole(...UserRole[])` lançam `UnauthorizedError`/`ForbiddenError`.
- `apps/web/lib/api/assert-org-access.ts` — prioriza session cookie; mantém fallback por header (`x-organization-id`/`x-user-id`) pra connectors continuarem funcionando.
- `apps/web/components/layout/app-shell.tsx` — sem chrome (sidebar/topbar) quando não autenticado, pra `/login` renderizar limpo.
- `apps/web/components/layout/topbar.tsx` — mostra `nome · role` e botão de logout quando logado.
- `prisma/seed.ts` — gera `passwordHash` via bcrypt para os 2 usuários (`SEED_PASSWORD` env, default `changeme123`).
- `.env.example` — `AUTH_SECRET` e `AUTH_SESSION_TTL_HOURS`.
- `apps/web/package.json` — `bcryptjs`, `jose`, `@types/bcryptjs`.
- `package.json` (root) — `bcryptjs` + types pro seed.

### Decisões importantes

- **Custom auth, não Auth.js/NextAuth.** App é B2B/interno, tem tenant via `Organization`, `UserRole`, `AuditLog` — não precisa de providers OAuth nem das 3 tabelas extras do Prisma adapter.
- **JWT em cookie, não session-table.** Stateless, funciona em Edge middleware sem DB.
- **`bcryptjs` (pure JS), não `bcrypt`.** Funciona sem build nativo no Windows.
- **Connectors fora do middleware.** `/api/connectors/*` continua usando `assertOrgAccess` por header. Endurecer com `CONNECTOR_TOKEN` é tarefa separada.
- **Audit log nos eventos de login/logout.** Já existia `AuditLog` no schema; aproveitamos.

## Próximos passos para rodar

### 1. Subir Postgres + Redis

Não rodei `pnpm install` final + migration porque não há `.env` nem Postgres/Redis disponíveis na máquina. Caminho mais simples: Docker Compose (não criado ainda — me peça se quiser). Alternativa: instalar Postgres 16 e Redis nativos no Windows.

### 2. Criar `.env` na raiz

Copiar de `.env.example` e preencher:

```
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/bambu_farm?schema=public"
REDIS_URL="redis://localhost:6379"
AUTH_SECRET="<gerar 48 bytes hex>"
AUTH_SESSION_TTL_HOURS="12"
```

Para gerar `AUTH_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 3. Instalar e migrar

```powershell
cd C:\Users\GuhVa\projects\PrinterDashBoard
npx pnpm@10.10.0 install
npx pnpm@10.10.0 exec prisma migrate dev --name add_user_password
npx pnpm@10.10.0 db:seed
npx pnpm@10.10.0 dev
```

> `pnpm` global está bloqueado por permissão no Program Files; `npx pnpm@10.10.0` funciona sem precisar de admin. Se quiser instalar `pnpm` permanentemente, rode PowerShell como admin: `corepack enable && corepack prepare pnpm@10.10.0 --activate`.

### 4. Login dev

- `owner@novafabrica3d.local` / `changeme123` (role OWNER)
- `ops@novafabrica3d.local` / `changeme123` (role OPERATOR)

Trocar pela var `SEED_PASSWORD` antes de rodar o seed se quiser outra senha.

## Pendências relacionadas (não bloqueantes)

- **Connector auth**: `/api/connectors/*` ainda confia em `x-organization-id`. Validar `CONNECTOR_TOKEN` (header `Authorization: Bearer ...`) com env `CONNECTOR_TOKEN` numa wrapper similar ao `assertOrgAccess`.
- **Gates por role**: existem `requireUser`/`requireRole`, mas as rotas atuais usam `assertOrgAccess` direto. Migrar rotas sensíveis (admin, mutations) para chamar `requireRole('OWNER', 'ADMIN')` quando fizer sentido.
- **Reset de senha / criar user**: não tem fluxo. Por enquanto, criar via seed ou Prisma Studio.
- **Rate limit no /api/auth/login**: sem proteção contra brute force. Para prod, adicionar (ex.: middleware com Redis counter).
- **CSRF**: como o cookie é `sameSite=lax` e o endpoint só aceita JSON, é OK pra fluxo atual. Se adicionar form HTML clássico, considerar CSRF token.
- **Refresh token**: hoje JWT com TTL de 12h e re-login obrigatório. Suficiente pra agora.

## Outros gaps do projeto (do briefing inicial)

Pra continuar depois deste:

1. Bambu adapter real (`apps/connector/src/adapters/bambu/bambu-dispatch-adapter.ts`)
2. File storage (`api/files/upload-url` é placeholder — S3/R2)
3. Resiliência: rate-limit, retry/timeout no `platform-api-client`, fallback de Redis
