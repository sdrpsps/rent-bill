# Architecture

## Overview

The app is a local-first CLI that can later be called by Hermes.

```text
CLI command
  -> service layer
    -> provider-agnostic vision extraction layer
      -> Qwen provider by default
      -> Gemini fallback provider when selected
    -> Zod validation
    -> SQLite repository
    -> monthly summary service
    -> template renderer
  -> JSON stdout
```

## Main Modules

### 1. CLI Layer
Responsible for parsing command arguments and printing JSON responses.

Recommended commands:

- `add`: extract one screenshot and save a bill item.
- `add-manual`: add a known item such as rent.
- `list`: list bill items by house and month.
- `render`: generate the monthly bill PNG.

### 2. Vision Extraction Provider
Responsible for converting one bill screenshot into structured JSON.

Inputs:

- `imagePath` for local files, converted to base64 data URLs
- `imageUrl` for HTTP(S) image URLs that Bailian can fetch
- optional `hint`
- optional `preferredMonth`

Output:

- `ExtractedBill` object matching `schemas/extracted-bill.schema.json`.

Provider selection:

- Default: `VISION_PROVIDER=qwen`.
- Qwen uses Alibaba Model Studio / Bailian OpenAI-compatible Chat Completions with the `openai` npm package.
- Gemini is retained as fallback only through `VISION_PROVIDER=gemini`.
- `provider-info` reports the active provider, model, and missing required environment variables.

### 3. Validation Layer
Use Zod to validate every model response. Treat invalid JSON or schema failures as controlled JSON CLI errors instead of unhandled crashes.

### 4. Persistence Layer
Use SQLite. Keep database local in `data/rent-bill.db`.

Recommended tables:

- `BillItem`
- optional `House`

Store public money values as RMB yuan decimals in the domain model and CLI JSON. Repository code may round internally for arithmetic, but schemas, fixtures, renderer input, and CLI output use `amount` and `totalAmount`.

### 5. Summary Layer
Given `houseId` and `month`, fetch confirmed items and compute:

- `totalAmount`
- item list
- default rent-only summaries when only rent is known

Rent is the default recurring monthly charge. Non-rent fees are evidence-driven and must only appear when supplied by receipt, screenshot, or manual entry.

Do not compute per-person split or add any cost-sharing fields.

### 6. Renderer
Use an HTML template and CSS to render a stable card. Use Playwright to screenshot the card element.

Renderer input:

- `MonthlyBillSummary`

Renderer output:

- PNG file path

## Hermes Integration Later
Hermes should call the CLI and parse JSON stdout.

Example:

```bash
pnpm bill add --house-id apt-001 --image /path/from/hermes.jpg --hint "6月电费"
```

Hermes then replies to the user with a confirmation or asks for manual review.
