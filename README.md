# Bambu Farm Platform

Monorepo de producao para gerenciamento de farm de impressoras 3D Bambu Lab com control plane web, runtime de connector e base de dominio tipada para evolucao incremental.

O projeto atual nao usa API privada da Bambu, nao depende de scraping e ja possui uma arquitetura modular pronta para continuar em etapas sem reescrever o baseline.

## Stack

- Next.js 15 com App Router em `apps/web`
- Node.js + TypeScript em `apps/connector`
- Prisma + PostgreSQL
- Redis + BullMQ
- pnpm workspaces + Turborepo
- Zod para validacao
- React Hook Form + Recharts + Tailwind CSS

## Workspaces

- `apps/web`: UI operacional, API HTTP, services, repositories e politicas de dominio
- `apps/connector`: runtime externo para heartbeats, locks de fila, ingestao de status e resultados de job
- `packages/shared`: enums, schemas Zod, contratos, tipos e utilitarios compartilhados
- `packages/ui`: componentes reaproveitaveis sem regra pesada de negocio
- `packages/config`: presets compartilhados de lint e formatacao
- `prisma`: schema, migracoes futuras e seed operacional
- `docs`: documentacao viva do baseline implementado

## O que ja esta implementado

- Schema Prisma amplo para organizacao, impressoras, AMS, arquivos, perfis de impressao, jobs, fila, connector, alertas, notificacoes e auditoria
- Paginas web para dashboard, printers, jobs, queue, analytics e admin
- API tipada para operacoes de printers, jobs, queue, connectors, analytics, alerts, files e dashboard
- Services de dominio no backend do `apps/web`
- Politicas de elegibilidade de impressora e transicao de job no servidor
- Seed com dados consistentes para uso local
- Connector runtime com heartbeat e preparacao para lock e resultado de jobs

## Estado atual

O sistema esta em um baseline funcional de control plane e runtime interno. A parte de integracao real com impressoras Bambu ainda nao foi ligada a nenhum servico externo oficial, mas a superficie de dominio e os contratos internos ja existem para receber essa etapa sem quebrar o que ja foi construido.

## Documentacao

- [Setup local](./docs/setup.md)
- [Architecture overview](./docs/architecture.md)
- [Domain model](./docs/domain-model.md)
- [Current implementation](./docs/current-implementation.md)
- [API surface](./docs/api-surface.md)

## Comandos principais

```bash
pnpm install
pnpm db:generate
pnpm db:migrate:dev
pnpm db:seed
pnpm dev
```

## Dependencias locais

- PostgreSQL acessivel pela `DATABASE_URL`
- Redis acessivel pela `REDIS_URL`

## Regras de continuidade

- continuar sobre o codigo existente
- preservar tipagem forte e validacao com Zod
- nao mover regra pesada para componentes React
- nao inventar integracoes privadas
- evoluir por etapas sem simplificar a arquitetura
