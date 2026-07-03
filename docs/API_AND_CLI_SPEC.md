# API and CLI Spec

## Global Environment

```bash
VISION_PROVIDER=qwen
QWEN_API_KEY=your_qwen_key_here
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_MODEL=qwen3.6-plus
GEMINI_API_KEY=your_gemini_key_here
GEMINI_MODEL=gemini-2.5-flash
DATABASE_URL=file:./data/rent-bill.db
NODE_ENV=development
```

Qwen is the preferred default provider. Gemini is retained as a fallback provider when `VISION_PROVIDER=gemini`.

The provider reads the active Qwen model from `QWEN_MODEL`; do not hard-code a specific Qwen model in provider code.

The example configuration uses `qwen3.6-plus`, but the code should work if `QWEN_MODEL` or `GEMINI_MODEL` changes to another compatible model.

## Command: add

Extract one bill screenshot and save confident bill items. One screenshot may contain either one fee or multiple distinct fees. `--hint` is optional context, not a required manual category label.

For multi-item screenshots, the vision layer may return receipt-level fields in a `shared` object, such as `sourceType`, `receiptDate`, `paymentDate`, and `chargeMonth`. The CLI merges those fields into each saved item before writing to SQLite and before printing stdout.

```bash
pnpm bill add --house-id apt-001 --image ./data/uploads/property-receipt.jpg
pnpm bill add --house-id apt-001 --image ./data/uploads/electricity.jpg --hint "6月电费"
pnpm bill add --house-id apt-001 --image-url "https://example.com/electricity.jpg" --hint "6月电费"
```

Exactly one of `--image` or `--image-url` is required.

- `--image` accepts a local JPEG/PNG/WEBP file. The CLI reads the file and sends Qwen an `image_url.url` value like `data:image/jpeg;base64,...`; the local file path is never sent to Qwen as a path.
- `--image-url` accepts an HTTP(S) image URL and passes it through as `image_url.url`. The URL must be reachable by Alibaba Model Studio / Bailian, so local network URLs and expired private links are not suitable.

Recommended usage:

- Prefer `--image` for local testing, privacy-sensitive bills, and WeChat/Hermes flows where the bot receives a file.
- Prefer `--image-url` when the image is already uploaded to OSS or another stable HTTPS location.

If Qwen returns a 403 or a premature-close fetch error, first verify that `QWEN_API_KEY`, `QWEN_BASE_URL`, and `QWEN_MODEL` match the exact invocation information shown by the Bailian console for that model. The base URL can differ between Bailian workspace endpoints and DashScope-compatible endpoints; use the endpoint shown in your model documentation.

## Command: provider-info

Shows active provider configuration without exposing secrets.

```bash
pnpm bill provider-info
```

Successful stdout:

```json
{
  "ok": true,
  "provider": "qwen",
  "model": "qwen3.6-plus",
  "configured": false,
  "missingEnv": ["QWEN_API_KEY", "QWEN_BASE_URL"]
}
```

## Command: delete

Delete stored bill item(s) before re-testing image extraction. The `--id` form deletes one item. The `--house-id --image` form deletes all items imported from that local image hash so the next `add --image` call can re-test the active vision provider.

```bash
pnpm bill delete --house-id apt-001 --image ./data/uploads/electricity.jpg
pnpm bill delete --id clx...
```

Use either `--id`, or both `--house-id` and `--image`. The image form hashes the local file and deletes items matching that house ID and image hash.

Successful stdout:

```json
{
  "ok": true,
  "deleted": true,
  "deletedCount": 1,
  "billId": "clx..."
}
```

Successful stdout:

```json
{
  "ok": true,
  "billId": "clx...",
  "billIds": ["clx..."],
  "savedCount": 1,
  "duplicateCount": 0,
  "reviewCount": 0,
  "message": "已保存 1 项，跳过 0 项重复账单。",
  "bill": {
    "chargeMonth": "2026-06",
    "type": "electricity",
    "label": "电费",
    "amount": 128.5
  }
}
```

Multi-item successful stdout:

```json
{
  "ok": true,
  "billIds": ["clx-water", "clx-parking"],
  "savedCount": 2,
  "duplicateCount": 0,
  "reviewCount": 0,
  "bills": [
    {
      "type": "water",
      "label": "水费",
      "amount": 11.07
    },
    {
      "type": "parking",
      "label": "车位费",
      "amount": 10
    }
  ]
}
```

Needs review stdout:

```json
{
  "ok": false,
  "needsReview": true,
  "message": "账单金额、月份或类型不确定，请人工确认。",
  "candidate": {
    "type": "electricity",
    "label": "电费",
    "chargeMonth": "2026-06",
    "amount": 128.5,
    "confidence": 0.62
  }
}
```

## Command: add-manual

Add a known bill item without model extraction. Useful for rent.

```bash
pnpm bill add-manual --house-id apt-001 --month 2026-06 --type rent --label 房租 --amount 1500
```

`--amount` accepts RMB yuan input, such as `1500` or `1886.09`. Public JSON uses yuan decimal fields (`amount`, `totalAmount`), not cent fields.

Rent is the default recurring monthly charge. Non-rent fees such as water, electricity, gas, parking, and property management are only included when provided by receipt, screenshot, or manual entry.

## Command: list

```bash
pnpm bill list --house-id apt-001 --month 2026-06
```

## Command: render

```bash
pnpm bill render --house-id apt-001 --house-name "Apt 302" --month 2026-06
```

Successful stdout:

```json
{
  "ok": true,
  "outputPath": "data/output/apt-001-2026-06.png",
  "chargeMonth": "2026-06",
  "totalAmount": 3429.7,
  "itemCount": 4
}
```

## Command: review-save

Optional phase-2 command. Saves a previously uncertain candidate after user confirmation.

```bash
pnpm bill review-save --house-id apt-001 --candidate-json ./data/review/candidate.json
```
