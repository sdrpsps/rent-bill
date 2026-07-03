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
For Qwen, send inline base64 data URLs in OpenAI-compatible message content:

```ts
content: [
  { type: "text", text: prompt },
  { type: "image_url", image_url: { url: "data:image/jpeg;base64,..." } }
]
```

The local MVP accepts JPEG, PNG, and WEBP images.

## Output Method
For Qwen, request `response_format: { type: "json_object" }`. The prompt must include the word `JSON`, because Qwen JSON Mode requires it.

Validate every parsed model response with `ExtractedBillSchema` locally.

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
- Keep prompts in `prompts/gemini-bill-extraction.md` until the prompt file is renamed in a later cleanup.
- Redact sensitive text in logs.
- Store raw text only if useful for debugging and never render sensitive account/address fields by default.
