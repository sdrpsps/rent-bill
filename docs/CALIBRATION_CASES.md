# Calibration Cases

## June Real Mixed Bill

The user collected money in June. The bill includes May rent and confirmed non-rent fees from provided receipts/screenshots.

Fixture:

```text
examples/calibration-real-bill.example.json
```

Expected title:

```text
2026年6月收款账单
```

Items:

| Item | Amount |
| --- | ---: |
| 水费 | CNY 11.07 |
| 车位费 | CNY 10.00 |
| 物业管理费 | CNY 313.00 |
| 电费 | CNY 35.70 |
| 燃气费 | CNY 16.32 |
| 5月房租 | CNY 1500.00 |

Expected total:

```text
11.07 + 10 + 313 + 35.7 + 16.32 + 1500 = 1886.09
```

Expected `totalAmount`:

```text
1886.09
```

Expected renderer signal:

```text
燃气费：¥16.32（¥10.20 + ¥6.12）
```

## July Default Rent-Only Bill

Fixture:

```text
examples/july-rent-only.example.json
```

Input:

```text
chargeMonth = 2026-07
rentBillingMonth = 2026-06
rent amount = 1500
no non-rent receipts or screenshots provided
```

Expected output:

```text
2026年7月收款账单
6月房租 ¥1500.00
合计 ¥1500.00
```

The system must not add water, electricity, gas, property management, parking, or other non-rent fees unless they are explicitly provided.

## Rules Verified

- Public amounts use RMB yuan via `amount` and `totalAmount`.
- June calibration totals exactly `1886.09`.
- July default rent-only case totals exactly `1500.00`.
- Gas components render clearly.
- Property receipt line items are split into water, parking, and property management.
- No cost-sharing fields or logic are introduced.
