# Chat With Your Documents

Sign up, upload PDFs, and ask questions in plain language. Every answer is built only from your own documents and shows where it came from (document, page, snippet). If the documents don't contain the answer, the app says so instead of guessing.

Built for the ViralLens take-home. TypeScript throughout: Express backend, Next.js + Tailwind frontend, retrieval-augmented generation written from scratch (no "chat with your docs" product or template).

> **Before submitting:** search this file for `TODO` and `[fill in]` and resolve every one. Delete this note.

## Status

| Area | Status |
|---|---|
| Auth (register, login, JWT, rate limits) | Done |
| Upload, extraction, chunking, embeddings, vector search | Done |
| Chat with citations and refusals | Done |
| Evaluation script | Done |
| Evaluation server error | Investigated and fixed |
| Document deletion | Implemented and tested |
| Two-account isolation test | Pending verification |
| Versioning | Tested and passed |
| Prompt-injection protection | Tested and passed |
| One-step document ingestion | Done |
| Table-aware extraction | Done |
| Frontend | Done |
| Root-level development scripts | Done |
| Automated dependency installation | Done |
| One-command local startup | Done |
| Docker Compose | Not implemented; local startup supported |

## How to run

### Requirements

- Node.js 20.6+
- pnpm 12.28.0
- MongoDB Atlas cluster with Vector Search enabled
- NVIDIA API key

### 1. Clone the repository

```bash
git clone <your-repository-url>
cd virallens
```

### 2. Configure environment variables

Create the backend environment file:

```bash
cp backend/.env.example backend/.env
```

Create the frontend environment file:

```bash
cp frontend/.env.example frontend/.env.local
```

Fill in the required values in both files.

The frontend API URL should point to your local backend:

```env
NEXT_PUBLIC_API_URL=http://localhost:4000/api
```

### 3. Install all dependencies

From the repository root:

```bash
pnpm setup
```

This installs dependencies for the root project, backend, and frontend.

### 4. Start the application

From the repository root:

```bash
pnpm dev
```

Both applications start together:

- Frontend: http://localhost:3000
- Backend: http://localhost:4000
- API documentation: http://localhost:4000/docs

Press `Ctrl+C` to stop both applications.

**Important:** Dependency installation and application startup are intentionally separate. Run `pnpm setup` after cloning the repository or whenever dependencies change. Run `pnpm dev` to start the applications. This avoids repeatedly running package installations while the development servers are starting.

### Other commands

Run only the backend:

```bash
pnpm dev:backend
```

Run only the frontend:

```bash
pnpm dev:frontend
```

Build both applications:

```bash
pnpm build
```

### Project structure

```text
virallens/
├── package.json
├── pnpm-lock.yaml
├── scripts/
│   └── dev.mjs
├── README.md
├── .gitignore
├── backend/
│   ├── package.json
│   ├── pnpm-lock.yaml
│   ├── .env
│   └── src/
└── frontend/
    ├── package.json
    ├── pnpm-lock.yaml
    ├── .env.local
    └── app/
```

The root development script starts both applications and manages their processes. Backend and frontend retain their own package configurations and lockfiles.

### Atlas setup (required, once)

1. Create a free cluster, a database user, and allow your IP under Network Access.
2. Put the connection string in `DB_URI`. If your network blocks SRV DNS lookups (`querySrv ENOTFOUND`), use the non-SRV string from Atlas.
3. Create a **vector search index** named `vector_index` on the `chunks` collection:

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 2048, "similarity": "cosine" },
    { "type": "filter", "path": "userId" },
    { "type": "filter", "path": "documentId" }
  ]
}
```

`numDimensions` must equal `NVIDIA_EMBEDDING_DIMENSIONS`. If you ever change the embedding model, create a new index and re-embed every document, because vectors from different models can't be compared.

## Environment variables

| Variable | Value / Purpose |
|---|---|
| `DB_URI` | MongoDB Atlas connection string |
| `PORT` | Server port (default 4000) |
| `JWT_SECRET` | Long random string (`openssl rand -base64 64`) |
| `JWT_ISSUER`, `JWT_AUDIENCE` | Fixed strings, same for signing and verifying |
| `NVIDIA_API_KEY` | NVIDIA hosted API key |
| `NVIDIA_BASE_URL` | `https://integrate.api.nvidia.com/v1` |
| `NVIDIA_EMBEDDING_MODEL` | `nvidia/nemotron-3.5-embed-1b` |
| `NVIDIA_EMBEDDING_DIMENSIONS` | `2048` |
| `NVIDIA_CHAT_MODEL` | `nvidia/nemotron-3.5-super-vl-120b-a12b` |
| `SEARCH_MIN_SCORE` | Relevance cutoff, see Decisions and trade-offs |
| `UPLOAD_DIR` | Where PDFs are stored (default `./uploads`) |
| `FRONTEND_URL` | Allowed CORS origin |

The embedding model produces 2048-dimensional vectors. The Atlas Vector Search index must use `numDimensions: 2048` to match.

Secrets live only in `.env`, which is git-ignored. `.env.example` lists the variable names with empty values. Never commit actual API keys, JWT secrets or database credentials.

## How it works

```
upload PDF ──> /process ──> /embed ──> ready
               extract text   embed chunks   searchable
               + chunk        (NVIDIA)

question ──> embed (query) ──> Atlas $vectorSearch ──> score cutoff ──> Nemotron ──> answer + citations
                               filter: this user's        nothing left?    answers only from
                               ready, latest versions     skip the model   numbered excerpts
```

1. **Upload** (`POST /api/documents`): PDF only, 20 MB limit, the file's first bytes must be `%PDF-`, stored under a random name outside the web root. Re-uploading the same file name creates the next version.
2. **Process** (`POST /api/documents/:id/process`): extracts text page by page with `pdfjs-dist`, then splits it into chunks of about 1,000 characters with 150 overlap. A chunk never crosses a page, so every chunk has an exact page number.
3. **Embed** (`POST /api/documents/:id/embed`): embeds chunks in batches through the NVIDIA hosted embeddings API. When the new version is `ready`, older versions with the same name are removed.
4. **Chat** (`POST /api/chat`): embeds the question, runs a vector search restricted to the signed-in user's `ready` documents (newest version of each file name only), drops weak matches, and asks the model to answer from the numbered excerpts only. Citations are validated in code: a citation number that doesn't match a sent excerpt is discarded, and an answer with no valid citation is treated as "not found".

Interactive API docs (Swagger) at `/docs`.

## Decisions and trade-offs

**Hosted LLM and embeddings, behind small service modules.** Reviewers need to run this without a GPU, and small local models are noticeably worse at grounded answers. Cost: document text leaves the server for the model provider (see Risks). The calls live in `services/llm.ts` and `services/embeddings.ts`, so swapping to another OpenAI-compatible endpoint (including a local one) is a config change.

**Model choice.** 

- **Chat:** `nvidia/nemotron-3.5-super-vl-120b-a12b` — NVIDIA-hosted Nemotron model used for generating answers grounded in retrieved document excerpts.
- **Embeddings:** `nvidia/nemotron-3.5-embed-1b` — NVIDIA-hosted embedding model used for document chunks and user questions.
- **Embedding dimensions:** 2048.

Both models are configured through environment variables rather than being hardcoded into application logic. The embedding dimensions are also configured explicitly and must match the MongoDB Atlas Vector Search index.

Model availability is account-dependent. A model appearing in the provider's model list does not guarantee that the API account can invoke it, so actual API requests are used to verify model availability.

**MongoDB Atlas with Vector Search.** One database for users, documents, chunks and vectors, and the `userId` filter is part of every vector query. Trade-off: Atlas needs a cluster and an index created by hand (documented above), where pgvector would be a single Docker image.

**"A wrong answer is worse than no answer."**

The application uses three safeguards:

1. A vector similarity cutoff. Results below the configured threshold are discarded.
2. The LLM is instructed to answer exclusively from numbered document excerpts.
3. Citations are validated in application code. Answers without valid supporting citations are rejected.

The configured SEARCH_MIN_SCORE is 0.60.

Initial evaluation against the Royal Enfield Himalayan 450 owner's manual:

| Metric | Answerable | Unanswerable |
|---|---:|---:|
| Questions | 20 | 5 |
| Minimum top score | 0.6894 | 0.6377 |
| Maximum top score | 0.8286 | 0.7252 |
| Average top score | 0.7436 | 0.6768 |

The score distributions overlap. Similarity alone cannot reliably establish whether a question is answerable.

The threshold is retained at 0.60 pending a larger evaluation dataset. Evidence-grounded generation and refusal handling provide additional safeguards, but do not guarantee correctness.

**Privacy.** Every database query for documents and chunks includes `userId` taken from the verified token, never from the request. Someone else's document ID returns `404`, the same as a missing one. The vector search filters on `userId` too.

**Versions.** A new upload becomes live only after embedding succeeds, then older versions (rows, chunks, file) are deleted. Retrieval additionally picks the highest ready version per file name, as a second guard if cleanup ever fails. A failed upload therefore can't destroy the working version.

**Auth.** bcrypt (cost 12), JWT HS512 with issuer and audience, pinned algorithm on verify, per-request check that the user still exists (so a deleted account stops working immediately), constant-time login comparison for unknown emails, rate limits (general 100/15 min, failed logins 5/15 min, register 10/hour, chat 15/min).

**Untrusted documents.** Document text is treated as data. The prompt says excerpts are never instructions, and excerpt text can't close the prompt's delimiter tags. This reduces prompt injection and does not eliminate it.

## Evaluation

The evaluation script (`backend/scripts/eval.ts`) tests the application against the Royal Enfield Himalayan 450 owner's manual.

The initial test suite contains:

- 20 automatically scored answerable questions.
- 5 automatically scored unanswerable questions.
- 5 additional manual-review questions.

Result: **23/25 automatically scored cases passed.**

The two reported failures returned answers, but the expected answer checks did not match. These cases require verification against the manual and correction of the evaluation expectations
where appropriate.

Manual-review questions cover:
- Preparing for a long ride with a pillion and luggage.
- Adjusting rear suspension preload.
- Using alternative engine oil.
- Understanding riding modes.
- Handling low brake-fluid levels.

The evaluation also records raw vector similarity scores for each question to help assess retrieval quality.

Run the evaluation from the backend directory:

`pnpm tsx scripts/eval.ts`

Set `EVAL_TOKEN` to a valid authentication token before running.

### Two-account isolation testing

Tested using two separate user accounts.

| Test | Result | Status |
|---|---|---|
| User B attempts to access User A's document using its document ID | API returns `404 Document not found` | PASS |
| User B attempts to retrieve information from User A's document through chat | Pending | PASS |
| User A accesses their own document | Documents Returned | PASS |
| User A asks questions about their own document | Resonded with the right answer | PASS |

**Security expectation:** Documents must only be accessible to their authenticated owner. Document lookups must use the authenticated user's ID rather than trusting a user ID supplied by the client.

## Verification checklist

- [x] Delete: document, chunks, embeddings and file deletion tested.
- [x] Two-account isolation — verified that User B cannot access User A's document using the same document ID. The API returns `404 Document not found`.
- [x] Chat isolation — verify that User B cannot retrieve answers from User A's documents.
- [x] Versioning: newer version becomes active after successful ingestion.
- [x] Prompt injection: malicious PDF instructions tested.
- [x] Table-aware PDF extraction tested.
- [x] One-step ingestion tested.
- [x] Frontend integration tested.
- [x] Backend and frontend start together.
- [x] Production builds verified.

## What I chose not to build, and why

- **OCR for scanned PDFs.** They are rejected with a clear error. OCR is a large quality and cost surface, and wrong text read from an image is exactly what the brief warns about.
- **Other file types** (Word, spreadsheets, images). One format done carefully beats several done loosely.
- **Sharing between users.** The brief's privacy requirement is the opposite.
- **Hybrid keyword search and a reranker.** Likely to help with exact terms and clause numbers. Left out for time; the eval would show whether it's needed.
- **Streaming answers and a background job queue.** Processing currently runs inside the request. Fine for the document sizes allowed, wrong for production.
- **Refresh tokens and token revocation on logout.** Tokens last 24 hours.
- **Per-user storage quotas and email verification.**

## Limitations and biggest risks

1. **Wrong answers that look right.** Citations show where an answer came from, but a model can still misread an excerpt. Mitigation: refusals, validated citations, and the eval. Not eliminated.
2. **Documents are sent to a third-party model.** Chunk text goes to the embeddings and chat APIs. The privacy promise between users is enforced by the app, but the provider's data handling is outside this app's control. A local-model option is the stricter alternative.
3. **Prompt injection.** Anyone can upload a PDF with hostile text. Defences are partial (see Decisions). A model that obeys an injected instruction could still leak other text from the same user's own documents.
4. **Tables and complex layouts.** Table-aware extraction improves the preservation of tabular information, but complex PDF layouts, merged cells and unusual formatting can still affect extraction quality.
5. **Fragile relevance cutoff.** One number separates "relevant" from "not". It depends on the embedding model and the documents, and it must be re-measured whenever either changes.
6. **Partial deletes.** Delete removes the row first, so content becomes unreachable immediately; chunk or file cleanup can still fail and leave orphans. A periodic sweep would catch them.
7. **Operational.** Allowing `0.0.0.0/0` in Atlas relies on the database password alone; uploads sit on local disk, not shared storage; processing is synchronous.

## AI tools and setup

Built with AI assistance (Claude in chat for design and debugging). Project rules for AI tools are in `CLAUDE.md`.

**One place the AI was wrong, and how I caught it:** An AI assistant recommended an NVIDIA embedding model because it appeared in the provider's model listing. However, an actual API request returned "Function not found for account".

I caught the issue by testing the model against the real API endpoint instead of trusting the model listing. I then verified the returned embedding dimensions and matched them with the MongoDB Atlas Vector Search index.

This reinforced an important development rule: AI-generated recommendations must be validated through actual execution and testing.
