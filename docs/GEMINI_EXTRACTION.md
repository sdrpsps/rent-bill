# Vision Extraction Design

## Preferred Provider
Qwen through Alibaba Model Studio / Bailian is the preferred default provider. Use the OpenAI-compatible Chat Completions API with the `openai` npm package.

Gemini is retained as a fallback provider only when `VISION_PROVIDER=gemini`.

## SDKs
- Qwen default: `openai`.
- Gemini fallback: `@google/genai`.

## Provider and Model Selection
Read provider and model names from environment:

```bash
VISION_PROVIDER=qwen
QWEN_MODEL=qwen3.6-plus
GEMINI_MODEL=gemini-2.5-flash
```

Use `QWEN_MODEL` for the concrete Qwen model name; provider code must pass the configured value through to the API.

Do not hardcode the provider or model in many files. Centralize them in config.

## Input Method
For Qwen, always use OpenAI-compatible `image_url` message content. The value can be either a base64 data URL created from a local file or a remote HTTP(S) image URL:

```ts
content: [
  { type: "image_url", image_url: { url: "data:image/jpeg;base64,..." } },
  { type: "text", text: context }
]
```

```ts
content: [
  { type: "image_url", image_url: { url: "https://example.com/electricity.jpg" } },
  { type: "text", text: context }
]
```

The local MVP accepts JPEG, PNG, and WEBP files through `--image`, converts them to base64 data URLs, and sends those to Qwen. `--image-url` is also supported for HTTP(S) URLs that Bailian can fetch.

Prefer local files for CLI testing, privacy-sensitive bills, and WeChat/Hermes-style uploads. Prefer remote URLs when the image is already stored in OSS or another stable HTTPS location.

Do not send a local filesystem path such as `./data/uploads/electricity.jpg` as the model image URL; the API cannot read the caller's local disk.

## Output Method
Provider output structure is controlled by JSON Schema, not prompt text. Single-item extraction uses `schemas/extracted-bill.schema.json`; multi-item extraction uses a batch contract with optional receipt-level `shared` fields and `items` entries that follow the same single-item schema.

For Qwen, request structured output with:

```ts
response_format: {
  type: "json_schema",
  json_schema: {
    name: "extracted_bill",
    schema: extractedBillJsonSchema,
    strict: true
  }
}
```

For Qwen multi-item extraction, request the batch response format:

```ts
response_format: {
  type: "json_schema",
  json_schema: {
    name: "extracted_bill_batch",
    schema: extractedBillBatchJsonSchema,
    strict: true
  }
}
```

For Gemini, request structured output with:

```ts
config: {
  responseMimeType: "application/json",
  responseJsonSchema: extractedBillJsonSchema,
  temperature: 0
}
```

Validate every parsed model response with `ExtractedBillSchema` locally.
Validate multi-item responses with `ExtractedBillBatchSchema` locally, while continuing to accept a single extracted bill object as a one-item batch for compatibility.

Multi-item extraction may return shared receipt fields separately:

```json
{
  "shared": {
    "sourceType": "property_receipt",
    "receiptDate": "2026-05-06",
    "paymentDate": "2026-05-06",
    "chargeMonth": "2026-05"
  },
  "items": [
    {
      "type": "water",
      "label": "水费",
      "amount": 11.07,
      "currency": "CNY",
      "confidence": 0.9,
      "needsReview": false
    }
  ]
}
```

The local normalizer merges `shared` fields into each item before persistence.

The model must preserve distinct date/month concepts when visible:

- statement date
- receipt date
- payment date
- service period
- billing month
- charge month

Do not force every visible fee into the same month. A May charge can include April usage or an Apr-May service period.

## Error Handling Rules
Return a controlled JSON CLI error when:

- JSON parsing fails.
- Schema validation fails.

Return a structured `needsReview` extraction when:

- Amount cannot be read confidently.
- Month cannot be inferred from visible text or user hint.
- Bill type is ambiguous.

Do not silently save uncertain data.

## Troubleshooting Qwen Calls

When the CLI reports a 403 or a premature-close fetch error from `/compatible-mode/v1/chat/completions`, treat it as a provider configuration or endpoint issue before changing extraction logic:

- Verify `QWEN_API_KEY` belongs to the same Bailian/DashScope environment as the endpoint.
- Verify `QWEN_BASE_URL` exactly matches the base URL shown in the Bailian model documentation.
- Verify `QWEN_MODEL` supports image input.
- If using `--image-url`, make sure the URL is public or signed and reachable by Bailian.
- If using `--image`, the CLI sends a base64 data URL; the local path itself is not sent to Qwen.

## Calibration Rule

Rent is the default recurring monthly charge. Non-rent fees are evidence-driven: include water, electricity, gas, parking, property management, or other non-rent items only when they appear in the screenshot/receipt, user hint, or manual entry.

Some property-company receipts may bundle water, parking, and property-management charges across more than one service period. When this is visible, extract each line item with `sourceType: "property_receipt"`, preserve `servicePeriodStart` and `servicePeriodEnd`, and add a note such as `物业公司收据可能合并多期费用，以收据明细为准。` Do not infer or invent property-company fees solely from month parity or a fixed billing cycle.

Model output must use RMB yuan decimal amounts:

- Use `amount`, for example `1886.09`.
- Do not output `amountCents`, `totalCents`, or any cent-based public field.

## Draft Provider Interface

```ts
export type ExtractBillInput = {
  imagePath: string;
  hint?: string;
  preferredMonth?: string;
};

export type VisionProvider = {
  provider: "qwen" | "gemini" | "mock";
  model: string;
  extractBillFromImage(input: ExtractBillInput): Promise<ExtractedBill>;
};
```

## Implementation Notes
- Use MIME detection based on file extension or file signature.
- Keep output structure in `schemas/extracted-bill.schema.json`; prompts should not define output shape.
- Redact sensitive text in logs.
- Store raw text only if useful for debugging and never render sensitive account/address fields by default.
