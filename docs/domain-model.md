# Domain Model

## Visao geral

O schema Prisma atual modela a operacao de uma farm inteira, nao apenas uma UI demo. As entidades cobrem organizacao, ativos fisicos, fila, execucao, telemetria, alertas e auditoria.

## Organizacao e acesso

- `Organization`: tenant principal do sistema
- `User`: usuarios humanos com papel operacional
- `Location`: agrupamento fisico das impressoras

Enums relacionados:

- `UserRole`: `OWNER`, `ADMIN`, `OPERATOR`, `VIEWER`

## Impressoras e materiais

- `Printer`: cadastro canonico da impressora
- `PrinterStatusSnapshot`: telemetria temporal consultavel
- `PrinterEvent`: eventos discretos imutaveis
- `AmsUnit`: unidade AMS ligada a uma impressora
- `AmsSlot`: slot individual do AMS
- `Filament`: catalogo e saldo de material

Enums relacionados:

- `PrinterStatus`: `OFFLINE`, `IDLE`, `PREPARING`, `PRINTING`, `PAUSED`, `ERROR`, `MAINTENANCE`
- `AlertSeverity`: gravidade operacional usada em eventos e alertas

## Ativos de producao

- `Project`: agrupador logico de itens de producao
- `FileAsset`: arquivo imprimivel cadastrado
- `PrintProfile`: perfil reutilizavel de impressao

## Execucao de producao

- `Job`: ordem de producao
- `JobAttempt`: historico de tentativas de execucao
- `QueueEntry`: posicionamento em fila global ou fila de impressora

Enums relacionados:

- `JobStatus`: ciclo de vida do job
- `QueuePriority`: prioridade operacional do job/fila

## Infra operacional

- `ConnectorNode`: runtime externo cadastrado
- `ConnectorHeartbeat`: serie temporal de saude do connector
- `Alert`: incidente operacional ou tecnico
- `Notification`: registro de entrega para canais/usuarios
- `AuditLog`: trilha imutavel de acoes do sistema

Enums relacionados:

- `ConnectorStatus`: `ONLINE`, `DEGRADED`, `OFFLINE`, `STOPPED`

## Regras importantes refletidas no schema

- IDs usam `cuid()`
- entidades mutaveis usam `updatedAt`
- `QueueEntry.printerId = null` representa fila global
- `Job.printerId = null` permite planejamento sem binding imediato
- `maintenanceBlocked` em `Printer` permite politica de bloqueio operacional
- `JobAttempt` preserva historico operacional em vez de sobrescrever o estado
- `ConnectorHeartbeat` separa saude do runtime do estado agregado do connector

## Relacoes centrais

- uma `Organization` possui usuarios, impressoras, jobs, queue entries, connectors e alertas
- uma `Printer` pode ter snapshots, eventos, AMS, jobs, attempts, queue entries e alertas
- um `Job` se relaciona com projeto, arquivo, perfil, impressora opcional, attempts e queue entries
- um `QueueEntry` aponta para um `Job` e opcionalmente para uma `Printer`
- um `ConnectorNode` pode travar queue entries e registrar attempts

## O que este modelo ja viabiliza

- dashboard operacional com status agregado
- visao de fila global e por impressora
- auto-assign com base em elegibilidade
- historico de tentativas de job
- ingestao de telemetria em snapshots
- trilha de eventos e auditoria

## O que ainda nao esta fechado

- integracao externa real com impressoras
- politicas avancadas de agendamento
- autenticacao/autorizacao real para producao
- estrategia final de storage para upload de arquivos
