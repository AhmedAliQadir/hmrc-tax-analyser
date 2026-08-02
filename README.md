# HMRC Tax Analyser

Upload your HMRC payment records — payslips, P60s, P45s, or a screenshot of the "Your payments" page — and get a checked breakdown of income tax and National Insurance for every UK tax year they cover.

![HMRC Tax Analyser upload screen with a drop zone for payment data files](docs/screenshot.webp)

Full-stack TypeScript. React 18 + Vite + Tailwind on the front, Express on the back, Claude for document extraction only.

## The design decision worth knowing about

**The AI extracts. It does not calculate.**

Language models are good at reading a smudged payslip screenshot and telling you it says £2,500.00. They are not something you want deciding what you owe HMRC. So the two jobs are separated:

- **Extraction** — turning an arbitrary document into structured payment records — is where Claude is used, and only for unstructured input.
- **Calculation** — applying thresholds, bands and NI rates — is deterministic TypeScript reading a hard-coded table of official HMRC rates. Same input, same answer, every time, and you can read the arithmetic.

Structured uploads never reach the model at all. CSV and Excel files go through a column matcher with alias tables (`gross pay`, `gross`, `total pay`, `earnings`… all resolve to the same field), because a spreadsheet with headers does not need a language model to understand it.

## What it does

- **Ingests** CSV, Excel, PDF and image uploads
- **Extracts** payment records — date, employer, gross pay, income tax, National Insurance
- **Groups** records into UK tax years, respecting the 6 April boundary
- **Calculates** income tax and NI per year against official rates
- **Answers questions** about your own data through a chat panel
- **Exports** the result as a PDF

## Tax years covered

`2021-22` · `2022-23` · `2023-24` · `2024-25` · `2025-26`

The rates table carries the awkward cases rather than glossing them:

- **2022-23** uses a blended NI main rate of 13.25%, because the rate changed part-way through the year (13.25% April–October, 12% November–March)
- **2023-24** drops the additional-rate threshold from £150,000 to £125,140
- **2024-25** onward uses the reduced 8% NI main rate

## Security

Anyone uploading a P60 is handing over their salary history, so:

- `helmet` security headers
- CORS restricted to an allow-list, not `*`
- Tiered rate limiting — 100 requests / 15 min globally, 30 / hour on AI endpoints, 20 / hour on uploads
- Uploaded text is sanitised before it reaches a prompt, so a document cannot carry instructions to the model
- Errors are sanitised before they reach the client
- Session IDs are validated as UUIDs before any lookup

## Running it

**Prerequisites:** Node.js 18+ and an Anthropic API key.

```bash
git clone https://github.com/AhmedAliQadir/hmrc-tax-analyser.git
cd hmrc-tax-analyser
npm run install:all
```

Create `.env` in the project root:

```
ANTHROPIC_API_KEY=sk-ant-...
```

Then:

```bash
npm run dev
```

This starts both processes together — API on `http://localhost:3001`, client on `http://localhost:5180` with `/api` proxied through. Open the client.

| Command | What it does |
|---|---|
| `npm run dev` | Server and client together |
| `npm run dev:server` | API only, watch mode |
| `npm run dev:client` | Vite dev server only |
| `npm run install:all` | Install both root and client dependencies |

## Layout

```
server/
  index.ts            Express app, security middleware, rate limits
  routes/
    upload.ts         File intake
    extract.ts        Claude extraction + deterministic CSV/Excel parsing
    calculate.ts      Tax and NI calculation
    chat.ts           Q&A over extracted records
    export.ts         PDF output
  lib/
    taxRates.ts       Official HMRC rates, five tax years
    taxCalculator.ts  Banding and NI arithmetic
    validation.ts     UUID checks, prompt sanitisation, error scrubbing
client/src/
  FileUploader.tsx  DataTable.tsx  TaxSummary.tsx
  ChatPanel.tsx     ExportButton.tsx
```

## Accuracy

The rates are transcribed from published HMRC figures and the arithmetic is straightforward banding — but this is a tool for understanding your own records, not a substitute for advice or for HMRC's own figures. Check anything you intend to act on.

## Built by

[Ahmed Ali Qadir](https://ahmedaliqadir.github.io) — Full-Stack Engineer, AI Integration.
