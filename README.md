# Nebenkostenabrechnung: utility bill settlement for German rental buildings

[![CI](https://github.com/usmanazam747/nebenkostenabrechnung/actions/workflows/ci.yml/badge.svg)](https://github.com/usmanazam747/nebenkostenabrechnung/actions/workflows/ci.yml)

Every landlord in Germany who takes monthly prepayments must settle the running costs once a year. This demo does that for a whole building, including tenants who move mid-year and flats that stand empty. German and English. All data is invented.

**Live demo: https://usmanazam747.github.io/nebenkostenabrechnung/**

![Occupancy over the year, costs and heating](docs/calculator.png)

## What it handles

| Case | How it is solved | Rule |
|---|---|---|
| Different keys per cost | Floor area by default; people, flats or metered water where chosen | § 556a BGB |
| Tenant moves out in April | Days for most costs, degree days for base heating costs, because January costs more than July | § 9b HeizkostenV |
| Flat stands empty | The landlord pays for those days, not the neighbours | |
| Heating | 50 to 70% by use, the rest by area; exactly 70% where the law demands it | § 7 HeizkostenV |
| CO₂ costs | The 10-step table: the worse the building, the more the landlord pays | CO2KostAufG, annex |
| Administration and repairs | Recognised and kept with the landlord | § 1 (2) BetrKV |
| Statement arrives too late | Back payments are lost, refunds are still due | § 556 (3) BGB |

Each tenant gets a statement that prints cleanly on A4.

![Statement for one tenant](docs/statement.png)

## How it is built

The calculation is plain TypeScript without dependencies in [`src/lib`](src/lib). The React page only collects input and shows results.

- **Integer cents only.** [`distribute`](src/lib/money.ts) uses the largest remainder method, so the shares always add up to the bill.
- **Nothing disappears.** A test checks that tenants + vacancy + CO₂ share + non-allocable costs equal the total of all bills.
- **Bad input stops the calculation.** Overlapping tenancies, missing readings or a period over twelve months give a clear message instead of a wrong number.

Stack: Next.js 16 (static export), React 19, TypeScript, Tailwind CSS 4, Node's built-in test runner.

## Run it

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run lint && npm test && npm run build && npm run typecheck
```

## Limits

- Not legal advice. The rules were checked against gesetze-im-internet.de in December 2026.
- Heating and hot water from one shared boiler (§ 9 HeizkostenV) are not split. The example building heats its water in the flats.
- The cost split for new gas and oil heating systems (§ 5a CO2KostAufG) is not included.
- The degree-day table is the commonly used German one, not local weather data.
- Empty flats count as one person in the "people" key. This is a cautious choice in favour of the tenants.
- Input is not saved. Reloading the page brings the example back.
