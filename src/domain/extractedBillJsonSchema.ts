import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export type JsonSchemaObject = Record<string, unknown>;

export function getExtractedBillJsonSchema(): JsonSchemaObject {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), "schemas", "extracted-bill.schema.json"), "utf8")
  ) as JsonSchemaObject;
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
