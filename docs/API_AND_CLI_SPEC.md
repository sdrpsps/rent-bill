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

Extract one bill screenshot and save it if confident.

```bash
pnpm bill add --house-id apt-001 --image ./data/uploads/electricity.jpg --hint "6月电费"
```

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

Successful stdout:

```json
{
  "ok": true,
  "billId": "clx...",
  "message": "已保存 2026-06 电费 ¥128.50",
  "bill": {
    "chargeMonth": "2026-06",
    "type": "electricity",
    "label": "电费",
    "amount": 128.5
  }
}
```

Needs review stdout:

```json
{
  "ok": false,
  "needsReview": true,
  "message": "账单金额或月份不确定，请人工确认。",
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
pnpm bill add-manual --house-id apt-001 --month 2026-06 --type rent --label 房租 --amount 3200
```

`--amount` accepts RMB yuan input, such as `3200` or `1886.09`. Public JSON uses yuan decimal fields (`amount`, `totalAmount`), not cent fields.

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
