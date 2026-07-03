# Validation Checklist

## Functional
- [ ] Can add manual rent item.
- [ ] Can extract electricity screenshot with Qwen.
- [ ] Can extract water screenshot with Qwen.
- [ ] Can extract gas screenshot with Qwen.
- [ ] Can select Gemini fallback with `VISION_PROVIDER=gemini`.
- [ ] `provider-info` reports provider, model, and missing required env vars.
- [ ] Can list items by house and month.
- [ ] Can render PNG from stored items.
- [ ] Rendered image contains month, house name, item labels, item amounts, and total.
- [ ] Real calibration case totals exactly RMB 1886.09.
- [ ] Gas fee can render as `燃气费：¥16.32（¥10.20 + ¥6.12）`.
- [ ] Property-company receipt line items retain `sourceType: property_receipt`.
- [ ] Property-company bundled-billing note appears only when relevant evidence is present.
- [ ] Mixed service periods render without changing `totalAmount`.
- [ ] Rent-only month can render without inventing non-rent fees.
- [ ] Non-rent fees are included only from receipt, screenshot, or manual entry.
- [ ] No split count or per-person amount appears anywhere.

## Reliability
- [ ] Invalid model JSON does not crash the CLI.
- [ ] Low confidence extraction returns `needsReview`.
- [ ] Duplicate screenshot does not create duplicate item.
- [ ] Missing month is handled through user hint or review request.
- [ ] Amounts are represented as RMB yuan fields (`amount`, `totalAmount`) in schemas, fixtures, renderer input, and CLI output.
- [ ] Billing month, charge month, receipt date, payment date, and service period are not collapsed into one field.

## Privacy
- [ ] `.env` is ignored.
- [ ] `data/uploads/` is ignored.
- [ ] `data/*.db` is ignored.
- [ ] Full address/account IDs are not rendered by default.
- [ ] Raw model response is not logged unless debug mode is enabled.

## Developer Experience
- [ ] `pnpm typecheck` passes.
- [ ] Renderer can run from fixture JSON without Gemini.
- [ ] CLI stdout is parseable JSON.
- [ ] Errors return JSON with `ok: false`.
