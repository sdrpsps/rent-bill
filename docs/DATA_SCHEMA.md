# Data Schema

## Money

Amounts use RMB yuan as decimal numbers in public data:

```json
{
  "amount": 11.07,
  "currency": "CNY"
}
```

Do not expose minor-unit fields in public schemas, fixtures, CLI output, renderer input, or docs. At calculation boundaries, round safely to two decimal places so totals display predictably.

## BillItem

```prisma
model BillItem {
  id                 String   @id @default(cuid())
  houseId            String
  month              String
  billingMonth       String?
  chargeMonth        String?
  rentBillingMonth   String?
  servicePeriodStart String?
  servicePeriodEnd   String?
  type               String
  label              String
  amount             Float
  currency           String   @default("CNY")
  source             String?
  sourceType         String?
  sourceName         String?
  usage              String?
  usageText          String?
  statementDate      String?
  receiptDate        String?
  dueDate            String?
  paidDate           String?
  paymentDate        String?
  componentsJson     String?
  note               String?
  imagePath          String?
  imageHash          String?
  rawText            String?
  confidence         Float?
  needsReview        Boolean  @default(false)
  reviewReason       String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  @@index([houseId, month])
  @@index([houseId, month, type])
  @@index([houseId, imageHash])
}
```

`imageHash` is indexed but not unique because one screenshot can contain multiple distinct fee items. Duplicate imports should be detected at the bill-item level, not by blocking every second row from the same image.

## Types

```ts
type BillItemType =
  | "rent"
  | "water"
  | "electricity"
  | "gas"
  | "property_management"
  | "parking"
  | "other";

type SourceType =
  | "manual"
  | "property_receipt"
  | "electricity_app"
  | "gas_app"
  | "water_app"
  | "other_receipt"
  | "unknown";

type BillComponent = {
  label: string;
  amount: number;
  currency: "CNY";
  billingMonth?: string;
  servicePeriodStart?: string;
  servicePeriodEnd?: string;
  usage?: string;
  note?: string;
};

type BillItem = {
  type: BillItemType;
  label: string;
  amount: number;
  currency: "CNY";
  billingMonth?: string;
  servicePeriodStart?: string;
  servicePeriodEnd?: string;
  sourceType?: SourceType;
  sourceName?: string;
  usage?: string;
  components?: BillComponent[];
  note?: string;
  needsReview?: boolean;
  reviewReason?: string;
};

type BillSummary = {
  chargeMonth: string;
  rentBillingMonth?: string;
  title: string;
  items: BillItem[];
  totalAmount: number;
  currency: "CNY";
  notes?: string[];
  generatedAt: string;
};
```

## Billing Rules

- Rent is the default monthly charge.
- Rent is usually collected monthly in arrears. Example: in July, collect June rent by default.
- Non-rent fees are event-driven and included only when the user provides a receipt, screenshot, or manual entry.
- The system must not auto-generate water, electricity, gas, property management, parking, or other non-rent fees from month parity or a fixed billing cycle.
- If one fee is composed of multiple bills, use `components`.
- If a receipt contains multiple line items, split them into separate bill items when possible.

## Forbidden Fields

Do not add cost-sharing fields or logic:

```text
splitCount
perPerson
roommates
sharedBy
payerCount
amountPerPerson
```
