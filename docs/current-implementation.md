# Current Implementation Baseline

## Objetivo deste documento

Registrar o que ja existe no codigo para que as proximas etapas avancem sobre esse baseline sem regressao, sem reiniciar arquitetura e sem promover funcionalidades que ainda nao foram implementadas.

## Backend web ja implementado

O `apps/web` ja contem:

- route handlers em `app/api`
- repositories para acesso ao banco
- services para casos de uso
- mappers para DTOs
- policies de dominio
- cliente HTTP tipado para o frontend

## Areas funcionais existentes

## Dashboard

Ja entrega:

- KPIs de printers, jobs, alerts e queue
- lista recente de eventos
- resumo de queue
- jobs recentes

Base tecnica:

- `apps/web/server/services/dashboard-service.ts`
- `apps/web/app/api/dashboard/overview/route.ts`
- `apps/web/app/dashboard/page.tsx`

## Printers

Ja entrega:

- listagem
- detalhe
- snapshots
- eventos
- atualizacao via API

Base tecnica:

- `apps/web/app/api/printers`
- `apps/web/server/services/printer-service.ts`

## Jobs

Ja entrega:

- listagem paginada
- detalhe
- assign
- requeue
- cancel
- dispatch

Base tecnica:

- `apps/web/app/api/jobs`
- `apps/web/server/services/job-service.ts`
- `apps/web/server/services/dispatch-service.ts`

## Queue

Ja entrega:

- listagem com filtros
- reorder persistido
- auto-assign
- conceito de fila global e fila por impressora
- lock operacional para connector

Base tecnica:

- `apps/web/app/api/queue`
- `apps/web/server/services/queue-service.ts`
- `apps/web/server/policies/printer-eligibility-policy.ts`

## Connectors

Ja entrega:

- registro de connector
- heartbeat
- consulta do proximo job
- lock de queue entry
- registro de resultado de job
- ingestao de snapshot/status de printer

Base tecnica:

- `apps/web/app/api/connectors`
- `apps/web/server/services/connector-service.ts`

## Analytics e admin

Ja entrega:

- resumo de analytics
- analytics de jobs
- analytics de printers
- overview administrativo
- users, connectors, alerts e audit logs em tela/API

## Frontend ja implementado

Paginas existentes:

- `/`
- `/dashboard`
- `/printers`
- `/printers/[id]`
- `/jobs`
- `/jobs/[id]`
- `/queue`
- `/analytics`
- `/admin`

Padrao atual:

- hooks consomem API
- DTOs fortemente tipados
- componentes focam em exibicao
- regra pesada permanece no servidor

## Connector runtime atual

O `apps/connector` ja:

- sobe como processo separado
- conecta em Redis
- usa Prisma
- registra/atualiza seu proprio heartbeat
- cria serie temporal de heartbeat
- inicializa fila `connector-dispatch`
- deixa explicito que a integracao real com Bambu ainda nao foi implementada

## Shared package atual

`packages/shared` ja centraliza:

- enums compartilhados
- schemas Zod
- contratos do connector
- tipos derivados
- utilitarios como `queueNames`

## Pendencias reais

- autenticacao e autorizacao de producao
- upload/storage real de arquivos
- integracao externa oficial para execucao/telemetria
- scheduler mais avancado que o auto-assign atual
- observabilidade e resiliencia de producao para connector

## Tradeoffs atuais

- o seed acelera desenvolvimento e demonstra o fluxo, mas nao substitui integracao real
- o connector ja tem contratos e runtime, mas ainda opera como baseline interno
- a arquitetura esta pronta para crescer, porem ainda faltam adaptadores externos e hardening operacional
