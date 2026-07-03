# Implementation Plan

## Phase 1 - Bootstrap
- Create package.json, tsconfig, src folder.
- Install dependencies: TypeScript, tsx, commander, zod, openai, @google/genai, playwright, handlebars, prisma, @prisma/client.
- Add `.env.example` and `.gitignore`.
- Add scripts: `dev`, `bill`, `typecheck`, `test`, `prisma:generate`, `prisma:migrate`, `install:browsers`.

## Phase 2 - Schemas and Utilities
- Implement `BillTypeSchema`.
- Implement `ExtractedBillSchema`.
- Implement `MonthlyBillSummarySchema`.
- Add optional billing context fields: `billingMonth`, `chargeMonth`, service period, receipt/payment dates, `sourceType`, notes, and components.
- Implement money utilities:
  - parse and normalize RMB yuan string/number inputs.
  - format RMB yuan values as CNY.
  - sum decimal yuan amounts without floating-point drift.
- Implement date utility for `YYYY-MM` validation.

## Phase 3 - Database
- Add Prisma SQLite schema.
- Implement repository functions:
  - `createBillItem`
  - `findBillItemsByMonth`
  - `findDuplicateByImageHash`
  - `createManualBillItem`

## Phase 4 - Renderer
- Implement HTML template renderer.
- Add Playwright screenshot function.
- Make renderer work with `examples/monthly-summary.example.json` before Gemini integration.

## Phase 5 - CLI
- Add `add-manual`.
- Add `list`.
- Add `render`.
- Add `add` with a temporary mock extractor if Gemini is not implemented yet.

## Phase 6 - Vision Providers
- Implement provider-agnostic vision layer.
- Implement Qwen provider using OpenAI-compatible Chat Completions through `openai`.
- Keep Gemini provider using `@google/genai` as fallback only.
- Support image input.
- Request JSON structured output.
- Validate with Zod.
- Convert uncertain results to `needsReview`.
- Calibrate extraction and renderer with real mixed-period bill cases.

## Phase 7 - End-to-End
- Run local test with several screenshots.
- Confirm duplicate detection works.
- Confirm render output is stable and visually acceptable.
- Confirm every CLI command emits JSON stdout.
- Confirm combined items and mixed service periods do not alter `totalAmount`.
- Confirm rent can be rendered as the default monthly charge by itself.
- Confirm non-rent fees are included only when provided by receipt, screenshot, or manual entry.

## Phase 8 - Hermes Integration Later
- Hermes calls CLI commands.
- Hermes passes image path and user hint.
- Hermes sends generated PNG back to user.
