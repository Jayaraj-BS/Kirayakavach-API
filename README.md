# KirayaKavach API

NestJS backend for **KirayaKavach**, an AI rental agreement red-flag scanner for Indian residential tenancies. It reads a rental agreement PDF clause by clause, rates the risk of each clause with an LLM, and links risky clauses to the relevant tenancy law text using embeddings-based retrieval.

**Live app:** https://kirayakavach.vercel.app
**API:** https://kirayakavach-api.onrender.com
**Frontend repo:** https://github.com/Jayaraj-BS/Kirayakavach-Angular

> Information tool only, not legal advice. The law text currently loaded is **sample data** and will be replaced with official sections.

## What it does

1. Accepts a PDF upload and extracts its text
2. Checks that the document is actually a residential rental agreement, and rejects it otherwise
3. Splits the text into individual clauses
4. Analyses each clause with an LLM using **structured JSON output** (type, risk level, plain-English explanation, why risky, suggested change)
5. For amber and red clauses, retrieves the most relevant law section by semantic search and attaches it as a citation, only if the match score passes a threshold

## Architecture

```mermaid
flowchart LR
  A[PDF upload] --> B[Text extraction]
  B --> C{Is it a rental agreement?}
  C -- No --> X[Reject with message]
  C -- Yes --> D[Clause splitting]
  D --> E[LLM: classify and rate each clause]
  E --> F{Amber or red?}
  F -- Yes --> G[Embedding search over law text]
  G --> H[Attach law reference]
  F -- No --> I[Result]
  H --> I
```

## Tech stack

- NestJS, TypeScript
- OpenAI API: chat completions with JSON schema output, `text-embedding-3-small` embeddings
- `pdf-parse` for text extraction
- In-memory vector search (cosine similarity) with embeddings cached to disk
- `@nestjs/throttler` for rate limiting, `@nestjs/config` for environment config

## API

### `GET /`
Health check. Returns `{ "status": "ok", "service": "KirayaKavach API" }`.

### `POST /scanner/upload`
Multipart form upload, field name `file`, PDF only, max 5 MB.

Example response (shortened):

```json
{
  "pages": 3,
  "summary": { "red": 2, "amber": 1, "green": 7 },
  "clauses": [
    {
      "id": 4,
      "label": "Clause 3",
      "text": "The Tenant shall pay a security deposit of six months' rent...",
      "analysis": {
        "clause_type": "security_deposit",
        "risk_level": "red",
        "explanation": "...",
        "why_risky": "...",
        "suggested_change": "..."
      },
      "law_reference": {
        "source": "sample-rent-act",
        "section": "Section 1",
        "text": "...",
        "score": 0.62
      }
    }
  ]
}
```

Errors return a `message` field, for example when the file is not a PDF, has no readable text, or is not a rental agreement.

## Project structure

```
src/
├── llm/          LLM client, prompts, JSON schemas (shared)
├── retrieval/    law ingestion, embeddings, similarity search (shared)
├── scanner/      upload endpoint, clause splitting, analysis pipeline
└── app.module.ts
data/
└── law/          law text files, one section per line starting with "12. "
```

`llm` and `retrieval` are separate modules so other projects can reuse them.

## Run locally

Requires Node.js 20+ and an OpenAI API key.

```bash
git clone https://github.com/Jayaraj-BS/Kirayakavach-API.git
cd Kirayakavach-API
npm install
cp .env.example .env     # then add your key
npm run start:dev
```

The API runs on `http://localhost:3000`. On startup, the law files in `data/law/` are embedded once and cached in `data/cache/` (git-ignored).

### Environment variables

| Variable | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key (required) |
| `OPENAI_MODEL` | Chat model name, for example `gpt-4o-mini` |
| `FRONTEND_URL` | Allowed CORS origin, no trailing slash |
| `PORT` | Set automatically by most hosts, defaults to 3000 |

Never commit `.env`. Only `.env.example` is tracked.

## Deployment

Deployed on Render as a Web Service.

- Build command: `npm install --include=dev && npm run build`
- Start command: `npm run start:prod`

The free tier sleeps when idle, so the first request after a pause can take about a minute.

## Safeguards

- Rate limit: 5 requests per minute per IP
- 5 MB upload limit, PDF only
- Non-rental documents are rejected instead of analysed
- Law citations come only from loaded text, and are dropped when the match score is below a threshold
- Uploaded files are processed in memory and not saved to disk by this app. Extracted text is sent to the OpenAI API for analysis.

## Roadmap

- [ ] Replace sample law text with official sections (Karnataka Rent Act, Model Tenancy Act 2021)
- [ ] Mask personal data (names, addresses, ID numbers) before LLM analysis
- [ ] Evaluation set of sample agreements with measured accuracy and false-positive rate
- [ ] OCR for scanned PDFs
- [ ] Token, cost and latency logging

## Limitations

- English, text-based PDFs only
- The LLM can over-flag or miss clauses, so treat results as a first pass
- Current law references are placeholders until official text is loaded

## Author

**Jayaraj BS**: 
[LinkedIn](https://www.linkedin.com/in/jayaraj-bs/)
[GitHub](https://github.com/Jayaraj-BS)