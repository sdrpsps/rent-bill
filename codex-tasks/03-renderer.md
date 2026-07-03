# Codex Task 03 - Renderer

Implement monthly summary and PNG rendering.

Scope:

- Read monthly bill items from SQLite.
- Build `MonthlyBillSummary`.
- Render `templates/monthly-bill.html` with CSS.
- Screenshot `.bill-card` using Playwright.
- Add fixture render command using `examples/monthly-summary.example.json` if useful.

Acceptance:

- `pnpm bill render --house-id apt-001 --house-name "Apt 302" --month 2026-06` writes PNG.
- Output does not contain per-person or split fields.
