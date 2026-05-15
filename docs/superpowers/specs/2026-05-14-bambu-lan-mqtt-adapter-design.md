# Bambu LAN MQTT Adapter Design

## Goal

Replace the `BambuDispatchAdapterPlaceholder` in the connector with a real `BambuLanAdapter` that communicates with Bambu Lab printers via local network using FTPS (file transfer) and MQTTS (control commands). No Bambu Cloud dependency.

## Architecture

```
Connector                              Bambu Printer (LAN)
─────────────────────────────          ──────────────────────────
BambuLanAdapter
  importPrintFile()  ──FTPS:990───────▶  /userdata/cache/ftp/  (upload .3mf)
  dispatchJob()      ──MQTTS:8883──────▶  device/{serial}/request  (print command)
  fetchPrinterState()─MQTTS:8883──────▶  device/{serial}/report   (read status)
```

Both FTPS and MQTTS use the same credentials: username `bblp`, password = printer's `accessCode` (8-character code displayed on printer screen).

## Components

### Schema: `Printer.accessCode`

New nullable field on the `Printer` model:

```prisma
accessCode  String?   @db.VarChar(64)
```

Migration: `ALTER TABLE "Printer" ADD COLUMN "accessCode" VARCHAR(64)`. Safe — nullable, existing rows get `NULL`.

### Shared schema: `bambuAdapterPrinterSchema`

In `packages/shared/src/schemas/printer.ts`, extend the existing printer schema (or define a new discriminated schema) to include `accessCode: z.string().max(64).nullable().optional()`.

### Web: Printer form `accessCode` field

`PrinterFormSlideOver` gets an `accessCode` input (label: "Access Code", placeholder: "8-char code from printer screen"). Shown only when vendor is `Bambu Lab`. Passed in the `createPrinter` payload.

`POST /api/printers` body already accepts everything from `createPrinterSchema`; extending the schema automatically makes it accepted.

### Connector: `BambuLanAdapter`

**File:** `apps/connector/src/adapters/bambu/bambu-lan-adapter.ts`

```typescript
export class BambuLanAdapter implements BambuDispatchAdapter {
  constructor(private readonly jobDownloader: JobDownloader) {}

  async fetchPrinterState(printer: PrinterConfig): Promise<PrinterStateResult>
  async validatePrinterAvailability(printer: PrinterConfig): Promise<void>
  async importPrintFile(printer: PrinterConfig, job: JobConfig): Promise<ImportResult>
  async dispatchJob(printer: PrinterConfig, job: JobConfig, importRef: string): Promise<void>
}
```

**`PrinterConfig`** carries `{ ipAddress, serialNumber, accessCode }`.

#### `fetchPrinterState` — MQTTS one-shot poll

```
1. Connect to mqtts://{ipAddress}:8883
   - clientId: `print-farm-{randomBytes(4).toString('hex')}`
   - username: 'bblp', password: accessCode
   - rejectUnauthorized: false  (self-signed cert on printer)
   - connectTimeout: 5000ms
2. Subscribe to device/{serialNumber}/report
3. On first message: parse JSON, extract status fields, disconnect
4. Timeout after 8s → throw PrinterCommunicationError
```

Map MQTT payload → `PrinterStateResult`:
- `print.gcode_state` → status (`IDLE`, `RUNNING` → `PRINTING`, `PAUSE` → `PAUSED`, `FAILED` → `ERROR`)
- `print.nozzle_temper` → `nozzleTemperatureC`
- `print.bed_temper` → `bedTemperatureC`
- `print.mc_percent` → `progressPercent`

#### `importPrintFile` — FTPS upload

```
1. Downloader fetches file bytes: GET /api/files/{fileAssetId}/download
2. Save to temp path: os.tmpdir()/{jobId}.3mf
3. FTPS connect to {ipAddress}:990
   - user: 'bblp', password: accessCode
   - secureOptions: { rejectUnauthorized: false }
4. Upload to /userdata/cache/ftp/{filename}
5. Disconnect, delete temp file
6. Return { importReference: filename }
```

Uses the `basic-ftp` npm package.

#### `dispatchJob` — MQTTS publish

```
1. Connect to mqtts://{ipAddress}:8883 (same credentials as fetchPrinterState)
2. Publish to device/{serialNumber}/request:
   {
     "pushing": { "sequence_id": "0", "command": "pushall", "version": 1, "push_target": 1 },
     "print": {
       "sequence_id": "1",
       "command": "project_file",
       "param": "Metadata/plate_1.gcode",
       "project_id": "0",
       "profile_id": "0",
       "task_id": "0",
       "subtask_id": "0",
       "url": "file:///userdata/cache/ftp/{importReference}",
       "bed_type": "auto",
       "timelapse": false,
       "bed_leveling": true,
       "flow_cali": true,
       "vibration_cali": true,
       "layer_inspect": false,
       "use_ams": false
     }
   }
3. Wait for ACK (subscribe device/{serialNumber}/report, wait for print.command === 'project_file', timeout 10s)
4. Disconnect
```

#### `validatePrinterAvailability`

Call `fetchPrinterState` → if status is not `IDLE`, throw `PrinterNotAvailableError`.

### Connector: `MultiPrinterAdapter` update

`apps/connector/src/adapters/multi-adapter.ts` already routes by vendor. Update the `pick` method:

```typescript
pick(vendor: string): BambuDispatchAdapter {
  if (vendor === 'Snapmaker') return this.snapmakerAdapter;
  if (vendor === 'Bambu Lab') return this.bambuLanAdapter;
  return this.bambuPlaceholder;
}
```

Wire `BambuLanAdapter` in connector bootstrap (`apps/connector/src/index.ts`).

### Environment variable

```
BAMBU_ADAPTER=lan
```

Currently `BAMBU_ADAPTER=mock` skips real adapters. When set to `lan`, the connector uses `BambuLanAdapter`. The `MultiPrinterAdapter` already vendor-routes, so this env var only affects the mock toggle in bootstrap.

### New dependencies

`apps/connector` package.json additions:

```json
"mqtt": "^5.0.0",
"basic-ftp": "^5.0.0"
```

## Data Flow

```
1. Operator registers printer with accessCode via web form
2. Printer saved to DB with accessCode, ipAddress, serialNumber
3. Dispatch worker picks up a job from the queue
4. MultiPrinterAdapter.pick('Bambu Lab') → BambuLanAdapter
5. validatePrinterAvailability: MQTTS poll → status IDLE ✅
6. importPrintFile: GET /api/files/{id}/download → FTPS upload to printer cache
7. dispatchJob: MQTTS publish project_file command
8. Job status updated to PRINTING
9. fetchPrinterState called periodically → progressPercent updates
10. When gcode_state === 'FINISH' → job marked COMPLETED
```

## Error Handling

- MQTTS connect timeout → `PrinterCommunicationError("MQTT connection timeout")`
- FTPS connect failure → `PrinterCommunicationError("FTPS connection failed")`
- Printer not IDLE at dispatch → `PrinterNotAvailableError`
- `accessCode` missing when LAN adapter needed → `BadRequestError("Printer accessCode required for Bambu LAN mode")`
- File not on disk → `JobDownloader` throws; job marked `FAILED`

## Out of Scope

- AMS filament slot selection (use default slot)
- Camera stream or thumbnail fetch
- Firmware update triggers
- Bambu Cloud fallback path
- Multi-plate .3mf support (always prints plate 1)
