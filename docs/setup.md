# Setup Local

## Pre-requisitos

- Node.js 20+ ou 22+
- pnpm 10.x
- PostgreSQL 16+
- Redis 7+

## 1. Variaveis de ambiente

Crie o `.env` na raiz com base no exemplo:

```powershell
Copy-Item .env.example .env
```

Revise pelo menos:

- `DATABASE_URL`
- `REDIS_URL`
- `NEXT_PUBLIC_APP_NAME`
- `CONNECTOR_NODE_NAME`
- `CONNECTOR_HEARTBEAT_INTERVAL_MS`
- `LOG_LEVEL`

## 2. Servicos locais

O projeto espera:

- PostgreSQL acessivel pela `DATABASE_URL`
- Redis acessivel pela `REDIS_URL`

Exemplo comum:

- PostgreSQL em `localhost:5432`
- Redis em `localhost:6379`

## 3. Instalar dependencias

```bash
pnpm install
```

## 4. Prisma Client

```bash
pnpm db:generate
```

## 5. Migracao local

```bash
pnpm db:migrate:dev --name init
```

## 6. Seed operacional

```bash
pnpm db:seed
```

O seed atual cria:

- 1 organizacao
- 2 usuarios
- 2 locations
- 4 printers
- AMS e slots para as printers compativeis
- filamentos
- projeto, arquivos e perfis de impressao
- jobs, attempts e queue entries
- snapshots e eventos de impressora
- connector, heartbeats, alerts, notifications e audit logs

## 7. Subir ambiente

```bash
pnpm dev
```

O Turbo deve subir:

- `apps/web` com Next.js
- `apps/connector` com `tsx`

## 8. Comandos uteis

```bash
pnpm build
pnpm lint
pnpm typecheck
pnpm db:studio
```

## Observacoes reais do estado atual

- a aplicacao web sobe localmente com o workspace atual
- a parte de connector real com impressoras ainda nao esta conectada a nenhum servico oficial da Bambu
- o seed e a API permitem navegar o produto com dados consistentes
- arquivos e telemetria ainda estao em baseline interno, sem integracao externa de producao
