# Connector

## Objetivo

O connector em `apps/connector` faz a ponte entre a plataforma cloud e a camada de dispatch Bambu sem inventar APIs privadas e sem usar scraping.

No baseline atual ele oferece:

- registro ou identificacao do connector na plataforma
- heartbeat periodico
- polling de jobs candidatos a dispatch
- lock de fila para evitar duplicidade
- download de arquivo de desenvolvimento via plataforma
- ciclo de dispatch por adapter
- reporter periodico de estado das impressoras
- adapter mock funcional para desenvolvimento

## Estrutura

- `src/index.ts`
- `src/bootstrap.ts`
- `src/logger.ts`
- `src/config/env.ts`
- `src/client/platform-api-client.ts`
- `src/heartbeat/heartbeat-service.ts`
- `src/jobs/job-poller.ts`
- `src/jobs/job-locker.ts`
- `src/jobs/job-runner.ts`
- `src/jobs/job-downloader.ts`
- `src/adapters/bambu/index.ts`
- `src/adapters/bambu/types.ts`
- `src/adapters/bambu/mock-bambu-adapter.ts`
- `src/adapters/bambu/bambu-dispatch-adapter.ts`
- `src/state/printer-state-reporter.ts`

## Variaveis de ambiente

- `CONNECTOR_ID`
- `CONNECTOR_TOKEN`
- `PLATFORM_API_URL`
- `POLL_INTERVAL_MS`
- `HEARTBEAT_INTERVAL_MS`
- `DOWNLOAD_DIR`
- `NODE_ENV`

Variavel adicional implementada para selecionar o adapter:

- `BAMBU_ADAPTER`
  Valores: `mock` ou `dispatch`

## Ciclo de vida

1. carrega e valida env vars com Zod
2. cria logger estruturado
3. identifica connector existente ou registra um novo
4. sobe heartbeat periodico
5. sobe reporter periodico de estado das impressoras
6. inicia polling de jobs
7. para cada queue entry candidata:
   - tenta lock remoto e lock local
   - marca o job como `DISPATCHING`
   - baixa o arquivo
   - valida disponibilidade da impressora no adapter
   - importa o arquivo no adapter
   - faz dispatch no adapter
   - reporta `PRINTING`
   - monitora o estado ate `COMPLETED` ou `FAILED`
   - reporta o resultado final para a plataforma

## Contrato do adapter Bambu

O contrato compartilhado fica em `packages/shared/src/contracts/bambu.ts` e define:

- `validatePrinterAvailability`
- `importPrintFile`
- `dispatchJob`
- `fetchPrinterState`

Essas operacoes recebem estruturas tipadas para:

- impressora
- job
- arquivo baixado localmente

E devolvem respostas explicitamente modeladas para:

- disponibilidade
- referencia de importacao
- referencia de dispatch
- snapshot de estado de impressora com eventual resultado terminal de job

## Adapter mock

O `mock-bambu-adapter.ts` foi feito para desenvolvimento local:

- simula validacao de disponibilidade
- simula importacao de arquivo
- simula dispatch
- simula progresso
- simula sucesso ou falha previsivel

Falha previsivel:

- se o titulo do job, nome do arquivo ou nome da impressora contiver `fail` ou `[fail]`

Duracao previsivel:

- `[fast]` acelera
- `[slow]` prolonga

## Download de arquivo em desenvolvimento

A plataforma agora expõe um download de desenvolvimento em:

- `/api/files/[id]/download`

Esse endpoint nao afirma integrar storage real. Ele gera um artefato de desenvolvimento consistente para que o connector consiga executar o fluxo ponta a ponta em ambiente local.

## O que falta para uma implementacao real

- autenticacao real entre connector e plataforma
- storage real com URLs assinadas de verdade
- adaptador Bambu baseado apenas em interfaces oficiais permitidas
- descoberta e registro real de impressoras
- persistencia de correlacao entre job da plataforma e execucao externa
- observabilidade operacional mais avancada

## O que o projeto nao faz nesta etapa

- nao implementa scraping
- nao inventa endpoint privado da Bambu
- nao afirma comunicacao real com a Bambu
- nao oculta que o adapter real ainda e placeholder
