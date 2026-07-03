# Codex Task 04 - Gemini Extraction

Implement Gemini screenshot extraction.

Scope:

- Use `@google/genai`.
- Read prompt from `prompts/gemini-bill-extraction.md`.
- Use `schemas/extracted-bill.schema.json` as response schema when supported.
- Validate with Zod locally.
- Convert model/schema failures to `needsReview` results.
- Wire into `pnpm bill add`.

Acceptance:

- `pnpm bill add --house-id apt-001 --image ./data/uploads/test.jpg --hint "6月电费"` emits JSON.
- Low confidence or ambiguity does not save automatically.
- Valid confident extraction saves the bill item.
