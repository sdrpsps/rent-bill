import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type JsonSchemaObject = Record<string, unknown>;

export function getExtractedBillJsonSchema(): JsonSchemaObject {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), "schemas", "extracted-bill.schema.json"), "utf8")
  ) as JsonSchemaObject;
}

export function getExtractedBillBatchJsonSchema(): JsonSchemaObject {
  const itemSchema = getExtractedBillJsonSchema();
  const { $schema, $id, title, description, ...itemContract } = itemSchema;
  void $id;
  void title;
  void description;
  const itemProperties = itemContract.properties as Record<string, unknown>;
  const sharedProperties = Object.fromEntries(
    [
      "month",
      "chargeMonth",
      "sourceType",
      "sourceName",
      "source",
      "statementDate",
      "receiptDate",
      "dueDate",
      "paidDate",
      "paymentDate",
      "rawText"
    ].map(field => [field, itemProperties[field]])
  );

  return {
    $schema,
    $id: "https://example.local/schemas/extracted-bills.schema.json",
    title: "ExtractedBillBatch",
    description:
      "One or more rental bill items extracted from a screenshot. Put receipt-level fields that apply to the entire screenshot in shared. Return every distinct fee visible in the image as a separate item.",
    type: "object",
    additionalProperties: false,
    properties: {
      shared: {
        description:
          "Fields that apply to the whole screenshot or receipt. Omit unavailable fields. Item-specific fields still belong on individual items.",
        type: "object",
        additionalProperties: false,
        properties: sharedProperties
      },
      items: {
        type: "array",
        minItems: 1,
        items: itemContract
      }
    },
    required: ["items"]
  };
}

export function getExtractedBillResponseFormat(): {
  type: "json_schema";
  json_schema: {
    name: string;
    description: string;
    schema: JsonSchemaObject;
    strict: boolean;
  };
} {
  return {
    type: "json_schema",
    json_schema: {
      name: "extracted_bill",
      description: "One rental bill item extracted from a bill screenshot.",
      schema: getExtractedBillJsonSchema(),
      strict: true
    }
  };
}

export function getExtractedBillBatchResponseFormat(): {
  type: "json_schema";
  json_schema: {
    name: string;
    description: string;
    schema: JsonSchemaObject;
    strict: boolean;
  };
} {
  return {
    type: "json_schema",
    json_schema: {
      name: "extracted_bill_batch",
      description: "One or more rental bill items extracted from a bill screenshot.",
      schema: getExtractedBillBatchJsonSchema(),
      strict: true
    }
  };
}
