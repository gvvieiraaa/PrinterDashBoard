# API Surface

## Objetivo

Listar a superficie HTTP atualmente implementada no `apps/web` para orientar as proximas etapas. Este documento descreve apenas o que ja existe no codigo.

## Convencoes

- entradas sao validadas com Zod
- DTOs do frontend vivem em `apps/web/lib/api/types.ts`
- route handlers delegam para services
- erros de dominio sao tratados pela camada de `safe-action`

## Dashboard

- `GET /api/dashboard/overview`
  Retorna visao resumida do dashboard operacional.

## Admin

- `GET /api/admin/overview`
  Retorna overview administrativo com usuarios, connectors, alerts e audit logs.

## Analytics

- `GET /api/analytics/summary`
  Retorna KPIs agregados.
- `GET /api/analytics/printers`
  Retorna metricas por impressora.
- `GET /api/analytics/jobs`
  Retorna metricas e timeline de jobs.

## Alerts

- `GET /api/alerts`
  Lista alertas.
- `POST /api/alerts/[id]/resolve`
  Resolve um alerta.

## Printers

- `GET /api/printers`
  Lista impressoras com paginacao/filtros.
- `POST /api/printers`
  Cria impressora.
- `GET /api/printers/[id]`
  Retorna detalhe da impressora.
- `PATCH /api/printers/[id]`
  Atualiza impressora.
- `GET /api/printers/[id]/events`
  Lista eventos da impressora.
- `GET /api/printers/[id]/snapshots`
  Lista snapshots da impressora.

## Jobs

- `GET /api/jobs`
  Lista jobs com filtros.
- `POST /api/jobs`
  Cria job.
- `GET /api/jobs/[id]`
  Retorna detalhe do job.
- `PATCH /api/jobs/[id]`
  Atualiza dados do job.
- `POST /api/jobs/[id]/assign`
  Faz assign do job para uma impressora.
- `POST /api/jobs/[id]/requeue`
  Reenfileira job.
- `POST /api/jobs/[id]/cancel`
  Cancela job.
- `POST /api/jobs/[id]/dispatch`
  Marca/aciona fluxo de dispatch interno.

## Queue

- `GET /api/queue`
  Lista queue entries com filtros por impressora, prioridade, status, material e busca textual.
- `POST /api/queue/reorder`
  Reordena entradas dentro de um escopo.
- `POST /api/queue/auto-assign`
  Tenta alocar jobs da fila global em impressoras elegiveis.

## Files

- `POST /api/files/upload-url`
  Prepara fluxo de upload.
- `POST /api/files/complete`
  Finaliza cadastro do arquivo.
- `GET /api/files/[id]`
  Consulta metadados do arquivo.

## Connectors

- `GET /api/connectors`
  Lista connectors cadastrados.
- `POST /api/connectors/register`
  Registra ou atualiza um connector.
- `POST /api/connectors/heartbeat`
  Persiste heartbeat e atualiza status do connector.
- `GET /api/connectors/jobs/next`
  Consulta proximo candidato a dispatch.
- `POST /api/connectors/[id]/job-lock`
  Trava uma queue entry para um connector.
- `POST /api/connectors/[id]/job-result`
  Registra resultado operacional de um job.
- `POST /api/connectors/[id]/printer-status`
  Persiste snapshot/status de impressora.

## Observacoes importantes

- a superficie de API ja e ampla e cobre o baseline operacional interno
- a presenca de endpoint nao significa integracao externa Bambu finalizada
- o connector atual conversa com o backend do proprio sistema, nao com APIs privadas
- as proximas etapas devem estender essa superficie preservando compatibilidade com os DTOs e services atuais
