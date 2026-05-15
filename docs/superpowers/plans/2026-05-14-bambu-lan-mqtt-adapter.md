# Bambu LAN MQTT Adapter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `BambuDispatchAdapterPlaceholder` in the connector with a real `BambuLanAdapter` that uploads the .3mf file via FTPS (port 990) and sends the print command via MQTTS (port 8883) using the printer's LAN credentials (`bblp` / `accessCode`).

**Architecture:** A new nullable `accessCode` field is added to the `Printer` model and flows through the shared schema → connector `platformPrinterSchema` → `requirePrinter()` mapping in `job-runner.ts`. `BambuLanAdapter` implements the `BambuDispatchAdapter` interface with three real methods: `fetchPrinterState` (one-shot MQTTS subscribe), `importPrintFile` (FTPS upload), and `dispatchJob` (MQTTS publish `project_file` command). The connector factory is updated to return `BambuLanAdapter` when `BAMBU_ADAPTER=lan`.

**Tech Stack:** Node.js, TypeScript, `mqtt` ^5.0, `basic-ftp` ^5.0, Prisma, Zod.

---

## File Map

| File | Action |
|---|---|
| `prisma/schema.prisma` | Add `accessCode String?` to `Printer` |
| `packages/shared/src/schemas/printer.ts` | Add `accessCode` to `printerSchema` |
| `packages/shared/src/contracts/bambu.ts` | Add `accessCode` to `bambuAdapterPrinterSchema` |
| `apps/connector/src/types.ts` | Add `accessCode` to `platformPrinterSchema` |
| `apps/connector/src/jobs/job-runner.ts` | Include `accessCode` in `requirePrinter()` |
| `apps/connector/package.json` | Add `mqtt` and `basic-ftp` deps |
| `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts` | **NEW** — real Bambu LAN adapter |
| `apps/connector/src/adapters/bambu/index.ts` | Wire `BambuLanAdapter` when `BAMBU_ADAPTER=lan` |
| `apps/connector/src/config/env.ts` | Add `'lan'` to `BAMBU_ADAPTER` enum |
| `apps/web/server/mappers/printer-mapper.ts` | Add `accessCode` to `toPrinterDto` |
| `apps/web/lib/api/types.ts` | Add `accessCode` to `PrinterSummaryDto` |
| `apps/web/components/printers/printer-form-slide-over.tsx` | Add Access Code field for Bambu Lab printers |
| `.env.example` | Document `BAMBU_ADAPTER=lan` |

---

### Task 1: Schema — add `Printer.accessCode`

**Files:**
- Modify: `prisma/schema.prisma`

- [ ] **Step 1: Edit the `Printer` model in `prisma/schema.prisma`**

Add `accessCode` after `ipAddress`:

```prisma
  ipAddress               String?
  accessCode              String?               @db.VarChar(64)
  createdAt               DateTime              @default(now())
```

- [ ] **Step 2: Create and apply migration**

```powershell
pnpm db:migrate:dev -- --name add_printer_access_code
```

Expected: migration file created with:
```sql
ALTER TABLE "Printer" ADD COLUMN "accessCode" VARCHAR(64);
```
Output ends with `✓ Generated Prisma Client`.

- [ ] **Step 3: Regenerate Prisma client**

```powershell
pnpm db:generate
```

Expected: `✓ Generated Prisma Client`.

- [ ] **Step 4: Commit**

```powershell
git add prisma/schema.prisma prisma/migrations/
git commit -m "feat(db): add accessCode nullable field to Printer"
```

---

### Task 2: Shared schemas — add accessCode throughout

**Files:**
- Modify: `packages/shared/src/schemas/printer.ts`
- Modify: `packages/shared/src/contracts/bambu.ts`

Context: `packages/shared` is imported by both the connector and web app. `printerSchema` is the base for the printer REST API. `bambuAdapterPrinterSchema` defines what the connector adapter receives. Both need `accessCode`.

- [ ] **Step 1: Add `accessCode` to `printerSchema` in `packages/shared/src/schemas/printer.ts`**

Find the `printerSchema` object and add `accessCode` after `ipAddress`:

```typescript
  ipAddress: z
    .string()
    .max(255)
    .regex(
      /^[a-zA-Z0-9][a-zA-Z0-9.\-_]*(:\d{1,5})?$/,
      'Must be a hostname or IP address (no protocol or path)',
    )
    .nullable()
    .optional(),
  accessCode: z.string().max(64).nullable().optional(),
```

- [ ] **Step 2: Add `accessCode` to `bambuAdapterPrinterSchema` in `packages/shared/src/contracts/bambu.ts`**

Find `bambuAdapterPrinterSchema` and add after `ipAddress`:

```typescript
  ipAddress: z.string().max(255).nullable().optional(),
  accessCode: z.string().max(64).nullable().optional(),
```

Also update `BambuAdapterPrinter` type — it's derived by `z.infer` so it updates automatically.

- [ ] **Step 3: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```powershell
git add packages/shared/src/schemas/printer.ts packages/shared/src/contracts/bambu.ts
git commit -m "feat(shared): add accessCode to printer and bambu adapter schemas"
```

---

### Task 3: Connector types and job-runner — propagate accessCode

**Files:**
- Modify: `apps/connector/src/types.ts`
- Modify: `apps/connector/src/jobs/job-runner.ts`

Context: `platformPrinterSchema` in `types.ts` is the Zod schema the connector uses to parse printer data from the web API. `requirePrinter()` in `job-runner.ts` maps `PlatformPrinter` → `BambuAdapterPrinter`. Both need `accessCode`.

- [ ] **Step 1: Add `accessCode` to `platformPrinterSchema` in `apps/connector/src/types.ts`**

Find `platformPrinterSchema` and add after `ipAddress`:

```typescript
  ipAddress: z.string().nullable().optional(),
  accessCode: z.string().nullable().optional(),
```

- [ ] **Step 2: Add `accessCode` to `requirePrinter()` in `apps/connector/src/jobs/job-runner.ts`**

Find the `requirePrinter` private method and add `accessCode` to the returned object:

```typescript
  private requirePrinter(candidate: PlatformQueueCandidate): BambuAdapterPrinter {
    if (!candidate.printer) {
      throw new Error(`Queue entry ${candidate.id} does not have an assigned printer`);
    }

    return {
      id: candidate.printer.id,
      name: candidate.printer.name,
      model: candidate.printer.model,
      vendor: candidate.printer.vendor,
      status: candidate.printer.status,
      serialNumber: candidate.printer.serialNumber,
      nozzleDiameterMm: candidate.printer.nozzleDiameterMm,
      ipAddress: candidate.printer.ipAddress,
      accessCode: candidate.printer.accessCode,
      hasAms: candidate.printer.hasAms,
      maintenanceBlocked: candidate.printer.maintenanceBlocked,
      maintenanceReason: candidate.printer.maintenanceReason,
      supportedMaterials: candidate.printer.supportedMaterials,
    };
  }
```

- [ ] **Step 3: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 4: Commit**

```powershell
git add apps/connector/src/types.ts apps/connector/src/jobs/job-runner.ts
git commit -m "feat(connector): propagate accessCode through platformPrinterSchema and requirePrinter"
```

---

### Task 4: Install mqtt and basic-ftp in connector

**Files:**
- Modify: `apps/connector/package.json`

- [ ] **Step 1: Install packages**

```powershell
pnpm --filter @print-farm/connector add mqtt basic-ftp
```

Expected: `apps/connector/package.json` now has `"mqtt"` and `"basic-ftp"` under `dependencies`.

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors (new packages include their own TypeScript types).

- [ ] **Step 3: Commit**

```powershell
git add apps/connector/package.json pnpm-lock.yaml
git commit -m "chore(connector): add mqtt and basic-ftp dependencies"
```

---

### Task 5: BambuLanAdapter — fetchPrinterState and validatePrinterAvailability

**Files:**
- Create: `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts`

Context: `BambuDispatchAdapter` interface is imported from `@print-farm/shared`. `BambuAdapterPrinter` now has `accessCode?: string | null`. The MQTTS connection uses `bblp` / `accessCode` credentials, self-signed cert (`rejectUnauthorized: false`), port 8883. The `mqtt` package v5 uses `mqtt.connectAsync` for promise-based connect.

- [ ] **Step 1: Create `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts`**

```typescript
import { randomBytes } from 'node:crypto';
import type { Logger } from 'pino';
import * as mqtt from 'mqtt';

import type {
  BambuDispatchAdapter,
  BambuPrinterState,
  BambuAdapterPrinter,
  DispatchJobInput,
  DispatchJobResult,
  FetchPrinterStateInput,
  ImportPrintFileInput,
  ImportPrintFileResult,
  ValidatePrinterAvailabilityInput,
  ValidatePrinterAvailabilityResult,
} from '@print-farm/shared';

import type { JobDownloader } from '../../jobs/job-downloader';

function requireAccessCode(printer: BambuAdapterPrinter): string {
  if (!printer.accessCode) {
    throw new Error(`Printer "${printer.name}" is missing accessCode — required for Bambu LAN mode`);
  }
  return printer.accessCode;
}

async function mqttConnect(
  host: string,
  port: number,
  username: string,
  password: string,
): Promise<mqtt.MqttClient> {
  return mqtt.connectAsync(`mqtts://${host}:${port}`, {
    clientId: `print-farm-${randomBytes(4).toString('hex')}`,
    username,
    password,
    rejectUnauthorized: false,
    connectTimeout: 5000,
  });
}

async function fetchMqttReport(
  ipAddress: string,
  serialNumber: string,
  accessCode: string,
  timeoutMs = 8000,
): Promise<Record<string, unknown>> {
  const client = await mqttConnect(ipAddress, 8883, 'bblp', accessCode);
  const topic = `device/${serialNumber}/report`;

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      void client.endAsync(true);
      reject(new Error(`MQTTS timeout after ${timeoutMs}ms waiting for printer report`));
    }, timeoutMs);

    client.subscribe(topic, (err) => {
      if (err) {
        clearTimeout(timer);
        void client.endAsync(true);
        reject(err);
      }
    });

    client.on('message', (_topic: string, payload: Buffer) => {
      clearTimeout(timer);
      void client.endAsync(true);
      try {
        resolve(JSON.parse(payload.toString()) as Record<string, unknown>);
      } catch (e) {
        reject(e);
      }
    });
  });
}

function mapGcodeState(gcodeState: string | undefined): BambuPrinterState['status'] {
  switch (gcodeState) {
    case 'RUNNING': return 'PRINTING';
    case 'PAUSE': return 'PAUSED';
    case 'FAILED': return 'ERROR';
    case 'IDLE': return 'IDLE';
    default: return 'OFFLINE';
  }
}

export class BambuLanAdapter implements BambuDispatchAdapter {
  constructor(
    private readonly downloader: JobDownloader,
    private readonly logger: Logger,
  ) {}

  async fetchPrinterState(input: FetchPrinterStateInput): Promise<BambuPrinterState> {
    const { printer } = input;
    const ip = printer.ipAddress ?? '';
    const serial = printer.serialNumber ?? '';
    const accessCode = requireAccessCode(printer);

    try {
      const report = await fetchMqttReport(ip, serial, accessCode);
      const print = report.print as Record<string, unknown> | undefined;

      return {
        printerId: printer.id,
        connected: true,
        status: mapGcodeState(print?.gcode_state as string | undefined),
        progressPercent: typeof print?.mc_percent === 'number' ? print.mc_percent : null,
        nozzleTemperatureC: typeof print?.nozzle_temper === 'number' ? print.nozzle_temper : null,
        bedTemperatureC: typeof print?.bed_temper === 'number' ? print.bed_temper : null,
        chamberTemperatureC: typeof print?.chamber_temper === 'number' ? print.chamber_temper : null,
        activeJobId: null,
        observedAt: new Date(),
        metadata: { adapter: 'bambu-lan', serial },
      };
    } catch (error) {
      this.logger.warn({ error, printerId: printer.id }, 'Failed to fetch Bambu printer state via MQTT');
      return {
        printerId: printer.id,
        connected: false,
        status: 'OFFLINE',
        progressPercent: null,
        nozzleTemperatureC: null,
        bedTemperatureC: null,
        chamberTemperatureC: null,
        activeJobId: null,
        observedAt: new Date(),
        metadata: { adapter: 'bambu-lan', error: String(error) },
      };
    }
  }

  async validatePrinterAvailability(
    input: ValidatePrinterAvailabilityInput,
  ): Promise<ValidatePrinterAvailabilityResult> {
    const state = await this.fetchPrinterState({ printer: input.printer });

    if (!state.connected) {
      return {
        available: false,
        checkedAt: new Date(),
        reasons: ['Printer is not reachable via MQTT'],
        metadata: { adapter: 'bambu-lan' },
      };
    }

    if (state.status !== 'IDLE') {
      return {
        available: false,
        checkedAt: new Date(),
        reasons: [`Printer is not idle (current status: ${state.status})`],
        metadata: { adapter: 'bambu-lan' },
      };
    }

    return {
      available: true,
      checkedAt: new Date(),
      reasons: [],
      metadata: { adapter: 'bambu-lan' },
    };
  }

  async importPrintFile(_input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    throw new Error('importPrintFile not yet implemented — see Task 6');
  }

  async dispatchJob(_input: DispatchJobInput): Promise<DispatchJobResult> {
    throw new Error('dispatchJob not yet implemented — see Task 7');
  }
}
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors (the two `throw` stubs satisfy the interface at compile time).

- [ ] **Step 3: Commit**

```powershell
git add apps/connector/src/adapters/bambu/bambu-lan-adapter.ts
git commit -m "feat(connector): add BambuLanAdapter with fetchPrinterState and validatePrinterAvailability"
```

---

### Task 6: BambuLanAdapter — importPrintFile (FTPS upload)

**Files:**
- Modify: `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts`

Context: `importPrintFile` receives a `file` with a `localPath` (already downloaded by `JobDownloader`). It uploads that file to the printer's FTPS server at `/userdata/cache/ftp/{filename}`. `basic-ftp` Client must be closed in a `finally` block.

- [ ] **Step 1: Add FTPS import and update `importPrintFile` in `bambu-lan-adapter.ts`**

Add the `basic-ftp` import at the top of the file (after the `mqtt` import):

```typescript
import { Client as FtpClient } from 'basic-ftp';
import path from 'node:path';
```

Replace the `importPrintFile` stub with:

```typescript
  async importPrintFile(input: ImportPrintFileInput): Promise<ImportPrintFileResult> {
    const { printer, file } = input;
    const ip = printer.ipAddress ?? '';
    const accessCode = requireAccessCode(printer);
    const filename = path.basename(file.localPath);

    const ftp = new FtpClient();
    ftp.ftp.verbose = false;

    try {
      await ftp.access({
        host: ip,
        port: 990,
        user: 'bblp',
        password: accessCode,
        secure: true,
        secureOptions: { rejectUnauthorized: false },
      });

      await ftp.uploadFrom(file.localPath, `/userdata/cache/ftp/${filename}`);

      this.logger.info({ printerId: printer.id, filename }, 'Uploaded .3mf via FTPS');

      return {
        imported: true,
        importReference: filename,
        importedAt: new Date(),
        message: `Uploaded ${filename} to printer cache`,
        metadata: { adapter: 'bambu-lan' },
      };
    } finally {
      ftp.close();
    }
  }
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add apps/connector/src/adapters/bambu/bambu-lan-adapter.ts
git commit -m "feat(connector): implement importPrintFile via FTPS in BambuLanAdapter"
```

---

### Task 7: BambuLanAdapter — dispatchJob (MQTTS publish)

**Files:**
- Modify: `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts`

Context: The `project_file` command tells the Bambu printer to load and print the file from its local cache. We publish to `device/{serial}/request` and wait for an ACK on `device/{serial}/report` (first message where `print.command === 'project_file'`), timing out after 10s.

- [ ] **Step 1: Replace the `dispatchJob` stub in `bambu-lan-adapter.ts`**

```typescript
  async dispatchJob(input: DispatchJobInput): Promise<DispatchJobResult> {
    const { printer, importReference } = input;
    const ip = printer.ipAddress ?? '';
    const serial = printer.serialNumber ?? '';
    const accessCode = requireAccessCode(printer);

    const client = await mqttConnect(ip, 8883, 'bblp', accessCode);
    const requestTopic = `device/${serial}/request`;
    const reportTopic = `device/${serial}/report`;

    const command = {
      print: {
        sequence_id: '1',
        command: 'project_file',
        param: 'Metadata/plate_1.gcode',
        project_id: '0',
        profile_id: '0',
        task_id: '0',
        subtask_id: '0',
        url: `file:///userdata/cache/ftp/${importReference}`,
        bed_type: 'auto',
        timelapse: false,
        bed_leveling: true,
        flow_cali: true,
        vibration_cali: true,
        layer_inspect: false,
        use_ams: false,
      },
    };

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        void client.endAsync(true);
        reject(new Error('Timeout waiting for Bambu ACK on project_file command'));
      }, 10_000);

      client.subscribe(reportTopic, (err) => {
        if (err) {
          clearTimeout(timer);
          void client.endAsync(true);
          reject(err);
          return;
        }

        client.publish(requestTopic, JSON.stringify(command), (pubErr) => {
          if (pubErr) {
            clearTimeout(timer);
            void client.endAsync(true);
            reject(pubErr);
          }
        });
      });

      client.on('message', (_topic: string, payload: Buffer) => {
        try {
          const msg = JSON.parse(payload.toString()) as Record<string, unknown>;
          const print = msg.print as Record<string, unknown> | undefined;
          if (print?.command === 'project_file') {
            clearTimeout(timer);
            void client.endAsync(true);
            resolve();
          }
        } catch {
          // ignore parse errors, keep waiting
        }
      });
    });

    this.logger.info({ printerId: printer.id, importReference }, 'Dispatched print job via MQTTS');

    return {
      accepted: true,
      dispatchReference: importReference,
      startedAt: new Date(),
      message: `Print command sent for ${importReference}`,
      metadata: { adapter: 'bambu-lan', serial },
    };
  }
```

- [ ] **Step 2: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 3: Commit**

```powershell
git add apps/connector/src/adapters/bambu/bambu-lan-adapter.ts
git commit -m "feat(connector): implement dispatchJob via MQTTS in BambuLanAdapter"
```

---

### Task 8: Connector factory and env — wire BambuLanAdapter

**Files:**
- Modify: `apps/connector/src/config/env.ts`
- Modify: `apps/connector/src/adapters/bambu/index.ts`
- Modify: `.env.example`

Context: `BAMBU_ADAPTER` is a Zod enum in `env.ts` currently accepting `'mock'` or `'dispatch'`. The adapter factory in `index.ts` creates the right adapter based on this value. We add `'lan'` as a new option.

- [ ] **Step 1: Add `'lan'` to `BAMBU_ADAPTER` enum in `apps/connector/src/config/env.ts`**

Find:
```typescript
  BAMBU_ADAPTER: z.enum(['mock', 'dispatch']).default('mock'),
```

Replace with:
```typescript
  BAMBU_ADAPTER: z.enum(['mock', 'dispatch', 'lan']).default('mock'),
```

- [ ] **Step 2: Update `apps/connector/src/adapters/bambu/index.ts`**

```typescript
import { BambuDispatchAdapterPlaceholder } from './bambu-dispatch-adapter';
import { BambuLanAdapter } from './bambu-lan-adapter';
import { MockBambuAdapter } from './mock-bambu-adapter';
import type { BambuAdapterFactoryArgs, ConnectorBambuAdapter } from './types';
import type { JobDownloader } from '../../jobs/job-downloader';

export function createBambuAdapter(
  args: BambuAdapterFactoryArgs,
  downloader?: JobDownloader,
): ConnectorBambuAdapter {
  if (args.env.BAMBU_ADAPTER === 'lan') {
    if (!downloader) throw new Error('JobDownloader is required for BAMBU_ADAPTER=lan');
    return new BambuLanAdapter(downloader, args.logger);
  }

  if (args.env.BAMBU_ADAPTER === 'dispatch') {
    return new BambuDispatchAdapterPlaceholder(args.logger);
  }

  return new MockBambuAdapter(args.logger);
}

export type { ConnectorBambuAdapter } from './types';
```

- [ ] **Step 3: Update `apps/connector/src/bootstrap.ts` to pass downloader to createBambuAdapter**

Find:
```typescript
  const bambuAdapter = createBambuAdapter({
    env,
    logger: logger.child({ component: 'bambu-adapter' }),
  });
```

Replace with:
```typescript
  const downloader = new JobDownloader(client, env.DOWNLOAD_DIR, logger.child({ component: 'job-downloader' }));

  const bambuAdapter = createBambuAdapter(
    { env, logger: logger.child({ component: 'bambu-adapter' }) },
    downloader,
  );
```

Also remove the separate `const downloader = new JobDownloader(...)` line that comes later (it's now declared here). The rest of `bootstrap.ts` that references `downloader` in `JobRunner` construction remains unchanged.

- [ ] **Step 4: Add BAMBU_ADAPTER=lan to .env.example**

Find the `BAMBU_ADAPTER="mock"` line and add a comment:

```
BAMBU_ADAPTER="mock"
# Set to "lan" to use real Bambu LAN MQTT/FTPS adapter (requires ipAddress and accessCode on each printer)
# BAMBU_ADAPTER="lan"
```

- [ ] **Step 5: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 6: Commit**

```powershell
git add apps/connector/src/config/env.ts apps/connector/src/adapters/bambu/index.ts apps/connector/src/bootstrap.ts .env.example
git commit -m "feat(connector): wire BambuLanAdapter, add BAMBU_ADAPTER=lan env option"
```

---

### Task 9: Web app — accessCode in printer DTO, mapper, and form

**Files:**
- Modify: `apps/web/server/mappers/printer-mapper.ts`
- Modify: `apps/web/lib/api/types.ts`
- Modify: `apps/web/components/printers/printer-form-slide-over.tsx`
- Modify: `apps/web/server/services/printer-service.ts`

Context: `toPrinterDto` in the mapper must expose `accessCode` so the connector (which calls `/api/printers`) can read it. The `PrinterSummaryDto` interface in `types.ts` needs the field. The registration form needs an "Access Code" input visible only when vendor is Bambu Lab. The printer service `create` and `update` already accept arbitrary fields from `createPrinterSchema` / `updatePrinterSchema` — since `accessCode` is now in the Zod schema and the Prisma schema, it flows through automatically via `printerRepository.create`.

- [ ] **Step 1: Add `accessCode` to `toPrinterDto` parameter type and return value in `apps/web/server/mappers/printer-mapper.ts`**

Add `accessCode?: string | null;` to the parameter type after `ipAddress`:

```typescript
  ipAddress?: string | null;
  accessCode?: string | null;
```

Add `accessCode: printer.accessCode ?? null,` to the returned object after `ipAddress`:

```typescript
    ipAddress: printer.ipAddress ?? null,
    accessCode: printer.accessCode ?? null,
```

- [ ] **Step 2: Add `accessCode` to `PrinterSummaryDto` in `apps/web/lib/api/types.ts`**

Add after `ipAddress`:

```typescript
  ipAddress: string | null;
  accessCode: string | null;
```

- [ ] **Step 3: Add accessCode state and field to `apps/web/components/printers/printer-form-slide-over.tsx`**

Add `const [accessCode, setAccessCode] = useState('');` after the `ipAddress` state line.

Add the input in the registration form's grid section (after the IP/hostname field):

```typescript
<div>
  <label className="label-dark">
    Access Code{' '}
    {spec.vendor === 'Bambu Lab' && (
      <span className="text-xs text-amber-400">(required for Bambu LAN)</span>
    )}
  </label>
  <input
    className="input-dark"
    value={accessCode}
    onChange={(e) => setAccessCode(e.target.value)}
    placeholder="8-char code from printer screen"
  />
</div>
```

Add `accessCode` to the `createPrinter` call payload (after `ipAddress`):

```typescript
...(accessCode.trim() ? { accessCode: accessCode.trim() } : {}),
```

- [ ] **Step 4: Typecheck**

```powershell
pnpm typecheck
```

Expected: no errors.

- [ ] **Step 5: Commit**

```powershell
git add apps/web/server/mappers/printer-mapper.ts apps/web/lib/api/types.ts apps/web/components/printers/printer-form-slide-over.tsx
git commit -m "feat(web): expose accessCode in printer DTO and registration form"
```

---

### Task 10: Final typecheck and end-to-end verification

- [ ] **Step 1: Full typecheck across all workspaces**

```powershell
pnpm typecheck
```

Expected: zero TypeScript errors.

- [ ] **Step 2: Verify adapter routes correctly (manual)**

Set `BAMBU_ADAPTER=lan` in the connector's `.env`. Start the connector:

```powershell
pnpm dev
```

Expected log line: `Connector bootstrap complete` with `"adapter": "lan"`.

- [ ] **Step 3: Verify accessCode field appears in printer form (manual)**

Open `http://localhost:3000/printers`, click "Add Printer", select any Bambu Lab model. Expected: an "Access Code" field with amber hint "(required for Bambu LAN)" is visible in the registration form.

- [ ] **Step 4: Final commit if needed**

```powershell
git status
# commit any remaining unstaged changes
```
