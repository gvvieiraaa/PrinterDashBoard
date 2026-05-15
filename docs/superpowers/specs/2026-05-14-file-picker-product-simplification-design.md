# File Picker & Product Simplification Design

## Goal

Replace the current Project → File → PrintProfile cascade in the product form with a simple file picker backed by a local folder (`PRINT_FILES_DIR`). The connector reads files directly from disk at dispatch time — no upload, no remote file storage.

## Architecture

```
PRINT_FILES_DIR/
  demogorgon.3mf
  suporte-mesa.3mf
  ...

Web App                           Connector
─────────────────────────────     ─────────────────────────
GET /api/files/scan               reads PRINT_FILES_DIR/{storageKey}
  └─ reads PRINT_FILES_DIR        └─ FTPs file to printer
  └─ returns [{name, sizeBytes}]
```

Both web app and connector share the same `PRINT_FILES_DIR` path (same machine or network mount).

## Components

### Env var

```
PRINT_FILES_DIR=/absolute/path/to/3mf-files
```

Added to `.env.example` for both `apps/web` and `apps/connector`.

### `GET /api/files/scan`

New route. Reads `PRINT_FILES_DIR`, filters `.3mf` files, returns:

```json
[{ "name": "demogorgon.3mf", "sizeBytes": 1234567 }]
```

No auth-scoping needed — files are org-shared by nature of being on the same machine. Route is still protected by `assertOrgAccess`.

### `GET /api/files/{id}/download`

Current implementation returns a development JSON blob. Replace with: stream the actual file from `PRINT_FILES_DIR/{fileAsset.storageKey}` using Node.js `fs.createReadStream`. This is what the connector calls via `JobDownloader` to get the file for FTPS transfer.

### FileAsset creation on product save

When a product is saved with a selected filename:
1. Upsert `FileAsset` by `storageKey` (filename) for the org's default project
2. Default project: auto-created once per org with name `"Default"` and slug `"default"` if it doesn't exist
3. `storageKey` = bare filename (e.g., `demogorgon.3mf`)
4. `checksum` = SHA-256 of file bytes (computed at upsert time)
5. `mimeType` = `"application/vnd.ms-package.3dmanufacturing-3dmodel+xml"`
6. `sizeBytes` = file stat

### Product form changes

- Remove `projectId` state and Project dropdown
- Remove `fileAssetId` cascade (was: pick project → pick file)
- Remove `printProfileId` state and PrintProfile dropdown
- Add `fileName` state: `<select>` populated from `GET /api/files/scan`
- `isValid` no longer requires `printProfileId`
- Submit payload: `{ ..., fileName }` — server resolves to `fileAssetId`

### Schema migration

`Product.printProfileId` becomes nullable:

```prisma
printProfileId  String?
printProfile    PrintProfile? @relation(...)
```

This requires a migration (`ALTER TABLE "Product" ALTER COLUMN "printProfileId" DROP NOT NULL`). Safe — existing rows keep their current value; new rows can omit it.

### API route changes

`POST /api/products` body: replace `fileAssetId` + `printProfileId` with `fileName: string`.  
`PATCH /api/products/{id}` body: `fileName?: string`.

Server resolves `fileName` → `fileAssetId` via upsert before calling `productService.create`.

### Product service / mapper

`printProfileId` becomes optional throughout (`product-service.ts`, `product-mapper.ts`, `ProductDto`).  
`toProductDto`: `printProfile` field becomes nullable.

### Connector: JobDownloader

No change to interface. `JobDownloader` already calls `GET /api/files/{id}/download` and saves locally. After this change, that route streams real bytes — so FTPS transfer will have a real `.3mf` to send.

## Data Flow

```
1. User opens /catalog/new
2. Form calls GET /api/files/scan → ["demogorgon.3mf", ...]
3. User selects "demogorgon.3mf" and fills product details
4. POST /api/products { fileName: "demogorgon.3mf", name, weightGrams, ... }
5. Server: upsert FileAsset(storageKey="demogorgon.3mf") → get fileAssetId
6. Server: create Product { fileAssetId, printProfileId: null, ... }
7. Product saved ✅

Later — job dispatch:
8. Connector: GET /api/files/{id}/download → streams demogorgon.3mf from disk
9. Connector: FTPS upload to printer
10. Connector: MQTT print command
```

## Error Handling

- `PRINT_FILES_DIR` not set or not a directory → `GET /api/files/scan` returns `[]` with a console warning
- File not found at dispatch time → `JobDownloader` throws; job fails with `FAILED` status
- `fileName` not found on disk at product save → `BadRequestError("File not found in PRINT_FILES_DIR")`

## Out of Scope

- Upload UI (files are placed manually in `PRINT_FILES_DIR`)
- Project management page (one auto-created default project per org)
- Print profile CRUD (profiles are optional; `.3mf` embeds all print settings)
- File deletion from disk via UI
