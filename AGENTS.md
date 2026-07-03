# AGENTS.md - Codex Instructions for Rent Bill Image Generator

## Project Mission
Build a Node.js / TypeScript MVP that turns rental utility bill screenshots into a clean monthly rent-bill PNG.

The core pipeline is:

1. Receive one bill screenshot path and optional user hint.
2. Use Qwen through Alibaba Model Studio / Bailian OpenAI-compatible Vision API to extract structured bill data.
3. Validate the extraction with JSON Schema/Zod.
4. Store confirmed bill items in SQLite.
5. Summarize a month for a house.
6. Render a deterministic HTML/CSS bill card to PNG with Playwright.

## Non-goals
Do not implement these unless explicitly requested later:

- Multiple personal WeChat account management.
- Multi-tenant permissions.
- Multi-person split / per-person amount fields.
- AI image generation for the final bill image.
- Python implementation.
- A full web dashboard.

## Required Tech Choices
Use this stack unless the user explicitly changes it:

- Runtime: Node.js 20+.
- Language: TypeScript.
- Package manager: pnpm.
- Preferred vision provider: Qwen through Alibaba Model Studio / Bailian OpenAI-compatible Chat Completions API.
- OpenAI-compatible SDK: `openai`.
- Gemini SDK: `@google/genai`, fallback provider only.
- Validation: Zod plus JSON Schema.
- Database: SQLite. Prisma is acceptable for MVP; if using another ORM, keep the schema equivalent.
- Template: Handlebars or another simple server-side HTML template engine.
- PNG output: Playwright Chromium screenshot.
- CLI: Commander.

## Vision Provider Requirements
Use Qwen as the default screenshot understanding and structured extraction provider. Gemini may remain as a fallback provider when `VISION_PROVIDER=gemini`, but Qwen is preferred.

Vision extraction must:

- Accept local JPEG/PNG/WEBP images.
- Support both single-item extraction and multi-item extraction from one screenshot. A screenshot may contain one fee or several distinct fees.
- For multi-item extraction, prefer a batch object with optional `shared` receipt-level fields plus `items`; merge shared fields into items locally while preserving backwards compatibility with single-item and `{ items }` outputs.
- Prefer inline base64 image input for the local MVP.
- Also support HTTP(S) image URLs for images already hosted on OSS or another URL that Bailian can fetch.
- For Qwen, use the OpenAI-compatible Chat Completions API with image input as `image_url`; local files become data URLs and remote images stay as HTTP(S) URLs.
- For Qwen, request structured output with `response_format: { type: "json_schema", json_schema: ... }` using `schemas/extracted-bill.schema.json` as the response contract.
- For Gemini, request structured output with `responseJsonSchema` using `schemas/extracted-bill.schema.json` as the response contract.
- Do not rely on extraction prompts to describe output shape; the JSON Schema is the single output-structure standard.
- Validate parsed output locally with Zod even if the provider was given the JSON Schema.
- Never invent unavailable fields.
- Set `needsReview: true` when type, month, or amount is uncertain.
- Preserve backwards-compatible single-item behavior and JSON output fields where practical, even when the CLI internally handles extraction results as a list.

The active provider must be configurable through `VISION_PROVIDER`, defaulting to `qwen`. Qwen settings use `QWEN_API_KEY`, `QWEN_BASE_URL`, and `QWEN_MODEL`; Gemini fallback uses `GEMINI_API_KEY` and `GEMINI_MODEL`. Do not hardcode a single Qwen model throughout the codebase.

## Data Rules
Use RMB yuan decimal numbers in public schemas, fixtures, CLI output, renderer input, and docs.

Canonical amount field:

- `amount`: RMB yuan decimal number, such as `11.07`, `35.7`, `1500`, or `1886.09`
- `currency`: `CNY`

Do not use `amountCents` or `totalCents` in public data models.

Canonical bill item fields:

- `id`
- `houseId`
- `month` in `YYYY-MM`
- `type`: `rent`, `water`, `electricity`, `gas`, `property_management`, `parking`, or `other`
- `billingMonth`: optional `YYYY-MM`, the usage/billing month the fee belongs to
- `chargeMonth`: optional `YYYY-MM`, the month this consolidated bill is collected
- `servicePeriodStart`: optional `YYYY-MM-DD`
- `servicePeriodEnd`: optional `YYYY-MM-DD`
- `label`
- `amount`
- `currency`, default `CNY`
- `source`
- `sourceType`: optional, such as `property_receipt`, `electricity_app`, `gas_app`, `manual`, or `other`
- `usageText`
- `statementDate`
- `receiptDate`
- `dueDate`
- `paidDate`
- `paymentDate`
- `components`: optional child amount components for bundled/combined items
- `note`
- `imagePath`
- `imageHash`
- `rawText`
- `confidence`
- `needsReview`
- `reviewReason`
- `createdAt`
- `updatedAt`

Do not add `splitCount`, `perPerson`, `roommates`, `sharedBy`, `payerCount`, `amountPerPerson`, or cost-sharing logic.

Month handling:

- `chargeMonth` is the month money is collected.
- `rentBillingMonth` is the rent month collected by default.
- `month` remains a compatibility field for CLI filters/output filenames.
- `billingMonth` is the month the usage or fee belongs to.
- `servicePeriodStart` and `servicePeriodEnd` represent multi-month services such as Apr-May property management.
- Do not force statement date, receipt date, payment date, service period, billing month, and charge month to be the same.

Billing behavior:

- Rent is the default monthly charge.
- Rent is usually collected monthly in arrears, such as collecting June rent in July.
- Non-rent fees are event-driven and must only be included when provided by receipt, screenshot, or manual entry.
- Do not automatically infer water, electricity, gas, property management, parking, or other non-rent fees from month parity or a fixed cycle.

## CLI Contract
Implement or preserve these commands:

```bash
pnpm bill add --house-id apt-001 --image ./data/uploads/electricity.jpg --hint "6月电费"
pnpm bill add --house-id apt-001 --image-url "https://example.com/electricity.jpg" --hint "6月电费"
pnpm bill delete --house-id apt-001 --image ./data/uploads/electricity.jpg
pnpm bill delete --id clx...
pnpm bill add-manual --house-id apt-001 --month 2026-06 --type rent --label 房租 --amount 1500
pnpm bill list --house-id apt-001 --month 2026-06
pnpm bill render --house-id apt-001 --house-name "Apt 302" --month 2026-06
```

All commands should print machine-readable JSON to stdout. Human-readable text can go to stderr.

## Expected Output Contract
`render` returns JSON like:

```json
{
  "ok": true,
  "outputPath": "data/output/apt-001-2026-06.png",
  "month": "2026-06",
  "totalAmount": 3429.7,
  "itemCount": 4
}
```

## Development Order
Implement in this order:

1. Project skeleton, TypeScript config, pnpm scripts.
2. Zod schemas and JSON Schemas.
3. Money/date utilities.
4. SQLite schema and persistence.
5. CLI commands using mocked extraction.
6. HTML/CSS renderer with sample data.
7. Qwen extraction provider and provider-agnostic vision layer.
8. Deduplication by image hash.
9. Review flow for uncertain extractions.
10. End-to-end tests with fixture JSON and sample images.

## Quality Bar
Before considering the MVP done:

- `pnpm typecheck` passes.
- `pnpm lint` passes if linting is configured.
- `pnpm test` passes if tests are configured.
- A sample JSON can render a PNG without Gemini.
- Gemini extraction failures return `needsReview` instead of crashing.
- Duplicate screenshots do not create duplicate bill items.
- No screenshots, database files, or API keys are committed.

## Coding Style
- Keep modules small and pure where possible.
- Use explicit return types for public service functions.
- Avoid global mutable state except initialized clients.
- Keep provider output structure in JSON Schema, not prompt text.
- Add comments only where they clarify non-obvious behavior.

## Security and Privacy
Utility bills can include names, addresses, account IDs, and payment metadata. Store only what is needed for the bill image. Do not render full addresses by default. Do not log raw Gemini responses unless in explicit debug mode.

## When the User Corrects Behavior
If the user corrects a repeated mistake or changes the architecture, update this `AGENTS.md` so future Codex sessions inherit the decision.
