# Rent Bill Image Generator - Codex Development Kit

This folder is a Codex-ready development handoff for a Node.js / TypeScript MVP.

Goal: generate a clean monthly rental bill image from utility bill screenshots.

Recommended pipeline:

```text
bill screenshots
  -> Qwen structured extraction
  -> Zod validation
  -> SQLite persistence
  -> monthly summary
  -> HTML/CSS template
  -> Playwright PNG screenshot
```

## Important Decisions

- Use JavaScript/TypeScript, not Python.
- Use Qwen through Alibaba Model Studio / Bailian OpenAI-compatible Vision API by default.
- Keep Gemini as a fallback vision provider through `VISION_PROVIDER=gemini`.
- Configure the active Qwen model through `QWEN_MODEL`; the example default is `qwen3.6-plus`, but provider code must not assume a specific Qwen model.
- Use deterministic HTML/CSS rendering for the final PNG.
- Do not implement multi-person split fields.
- Do not depend on WeChat integration in the MVP; Hermes can call the CLI later.

## Suggested First Codex Prompt

Use this in Codex from the repository root after placing these files in your project:

```text
Read AGENTS.md and the docs folder. Bootstrap the TypeScript project for the rent bill image generator. Implement the schemas, CLI skeleton, SQLite setup, sample renderer, and tests using the architecture described. Do not implement WeChat integration or split-count logic.
```

## Suggested Commands for the Final App

```bash
pnpm install
cp .env.example .env
pnpm prisma:generate
pnpm db:init
pnpm bill provider-info
pnpm bill add --house-id apt-001 --image ./data/uploads/electricity.jpg --hint "6月电费"
pnpm bill add-manual --house-id apt-001 --month 2026-06 --type rent --label 房租 --amount 3200
pnpm bill render --house-id apt-001 --house-name "Apt 302" --month 2026-06
```

`pnpm db:init` applies the MVP SQLite schema from `prisma/migrations` and is safe to run more than once. Prisma schema and migration files are still included for future Prisma workflows.

## Folder Contents

- `AGENTS.md`: Codex project instructions.
- `docs/`: architecture, implementation plan, CLI contract, and validation checklist.
- `schemas/`: JSON schemas for Gemini extraction and monthly summary.
- `prompts/`: shared vision extraction prompt.
- `templates/`: starter HTML/CSS bill card template.
- `examples/`: example JSON payloads, including the real calibration case.
- `codex-tasks/`: phased prompts you can feed to Codex.
