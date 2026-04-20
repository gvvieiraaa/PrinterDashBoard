# Architecture Overview

## Objetivo

Este repositorio foi estruturado para operar uma farm de impressoras 3D com separacao clara entre:

- control plane web
- runtime de connector
- dominio compartilhado
- persistencia central

A implementacao atual evita acoplamento entre UI, regras de negocio, filas e telemetria. Isso permite continuar as proximas etapas sem reconstruir o projeto do zero.

## Principios

- nenhuma dependencia de API privada da Bambu
- nenhum scraping
- validacao de entrada com Zod
- tipagem compartilhada entre camadas
- regras de negocio no servidor, policies e services
- componentes React focados em apresentacao e interacao
- persistencia como fonte de verdade

## Estrutura macro

## `apps/web`

Responsabilidades:

- renderizar as paginas operacionais
- expor a API HTTP do sistema
- centralizar services, repositories, mappers e policies
- coordenar filas, jobs, printers, connectors e analytics

Subcamadas importantes:

- `app/`: paginas e route handlers
- `lib/api/`: cliente tipado, tipos de DTO e utilitarios HTTP
- `server/repositories/`: acesso a banco
- `server/services/`: orquestracao de casos de uso
- `server/policies/`: regras de elegibilidade e transicao
- `server/mappers/`: transformacao para DTOs
- `server/queue/`: integracao com fila de dispatch
- `server/events/`: base para eventos de dominio

## `apps/connector`

Responsabilidades:

- manter runtime Node separado da interface web
- registrar heartbeat
- observar a fila operacional
- preparar o ciclo de lock e resultado de job
- servir como ponto de integracao futura com conectividade externa

O connector atual ainda nao faz despacho real para impressoras Bambu. Ele existe como runtime operacional interno, com contrato pronto para ser estendido.

## `packages/shared`

Responsabilidades:

- enums compartilhados
- contratos e inputs do connector
- schemas Zod
- tipos derivados dos schemas
- utilitarios compartilhados

Essa package e a barreira principal de consistencia entre frontend, backend e connector.

## `packages/ui`

Responsabilidades:

- componentes visuais reutilizaveis
- zero regra de negocio pesada

## `prisma`

Responsabilidades:

- schema de persistencia
- enums canonicos de estado
- relacoes entre entidades operacionais
- seed inicial coerente para desenvolvimento

## Fluxos ja modelados

## Fluxo de queue e dispatch

1. Um `Job` representa a intencao de producao.
2. Um `QueueEntry` representa o posicionamento do job em fila global ou dedicada.
3. O `queueService` permite listagem, reorder, auto-assign, lock e marcacao de dispatch.
4. O `connectorService` consegue consultar proximo item, travar entrada e registrar resultado.
5. O dispatch real para impressora ainda nao esta implementado.

## Fluxo de printer status

1. O connector pode registrar heartbeat.
2. O connector pode ingerir snapshots de status de impressora.
3. O backend persiste snapshot em `PrinterStatusSnapshot`.
4. O backend tambem atualiza o status agregado de `Printer`.
5. Um `PrinterEvent` e gerado para trilha operacional.

## Fluxo de jobs

1. Jobs possuem estado, prioridade e restricoes de material/nozzle/volume.
2. O backend registra `JobAttempt` para historico operacional.
3. Policies de transicao evitam mudancas invalidas de estado.
4. A UI consome DTOs prontos, sem embutir regra de dominio pesada.

## Decisoes importantes

- `Job.printerId` e opcional para permitir planejamento antes do binding final.
- `QueueEntry.printerId` tambem e opcional para suportar fila global.
- snapshots e eventos sao entidades diferentes para nao misturar serie temporal com historico discreto.
- regras de elegibilidade vivem no backend e nao na UI.
- auditoria ja existe para operacoes sensiveis como reorder, auto-assign e registro de connector.

## Estado arquitetural atual

O projeto ja passou da fase de scaffold. Ele tem:

- dominio persistido
- API com casos de uso reais
- camada de servico
- seed de operacao
- runtime de connector inicial

O que ainda falta e a integracao operacional externa de ponta a ponta com o ecossistema Bambu usando somente interfaces permitidas.
