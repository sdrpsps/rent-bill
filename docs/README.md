# Rent Bill MVP Notes

This directory keeps only current implementation notes. For executable contracts, prefer the code and schemas:

- CLI entry: `src/cli.ts`
- Domain schemas: `src/domain/schemas.ts`
- Provider JSON Schema: `schemas/extracted-bill.schema.json`
- Monthly summary JSON Schema: `schemas/monthly-bill-summary.schema.json`
- Database schema: `prisma/schema.prisma`

## Current Pipeline

```text
CLI
  -> vision provider when using add
  -> Zod validation
  -> SQLite persistence
  -> monthly summary
  -> Handlebars/CSS template
  -> Playwright PNG screenshot
  -> JSON stdout
```

`VISION_PROVIDER` defaults to `qwen`. Qwen uses the Alibaba Model Studio / Bailian OpenAI-compatible Chat Completions API through the `openai` package. Gemini remains a fallback only when `VISION_PROVIDER=gemini`. `VISION_PROVIDER=mock` is available for local development and tests.

## CLI Commands

```bash
pnpm bill provider-info
pnpm bill add --house-id apt-001 --image ./data/uploads/electricity.jpg --hint "6月电费"
pnpm bill add --house-id apt-001 --image-url "https://example.com/electricity.jpg" --hint "6月电费"
pnpm bill delete --house-id apt-001 --image ./data/uploads/electricity.jpg
pnpm bill delete --id clx...
pnpm bill add-manual --house-id apt-001 --month 2026-06 --type rent --label 房租 --amount 1500
pnpm bill list --house-id apt-001 --month 2026-06
pnpm bill render --house-id apt-001 --house-name "Apt 302" --month 2026-06
```

All commands print machine-readable JSON to stdout. `bill add` can save multiple confident items from one screenshot. Uncertain extraction returns `needsReview` instead of saving uncertain data.

## Data Rules

- Public amounts are RMB yuan decimals: `amount` and `totalAmount`.
- Currency is `CNY`.
- `month` is the CLI compatibility/filter month.
- `chargeMonth` is the month money is collected.
- `billingMonth` is the usage or fee month.
- `servicePeriodStart` and `servicePeriodEnd` preserve multi-month services.
- Rent is the default monthly charge.
- Non-rent fees are included only when provided by receipt, screenshot, or manual entry.
- Do not add cost-sharing fields such as `splitCount`, `perPerson`, `roommates`, `sharedBy`, `payerCount`, or `amountPerPerson`.

## Fixtures

The `examples/` files are active test fixtures:

- `examples/monthly-summary.example.json`
- `examples/calibration-real-bill.example.json`
- `examples/july-rent-only.example.json`

The calibration fixture verifies mixed service periods, bundled gas components, property receipt line items, and the total `1886.09`. The July rent-only fixture verifies that non-rent fees are not invented.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm bill --help
```
