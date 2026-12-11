# Project rules for AI assistants

Chat-with-your-documents app (RAG, built from scratch). Read this before changing code.

## Stack

- Backend: Express 5, TypeScript, ESM (`"type": "module"`), Mongoose 9 on MongoDB Atlas
- Retrieval: Atlas Vector Search (`$vectorSearch`, index `vector_index` on `chunks`)
- Models: NVIDIA hosted API (OpenAI-compatible): embeddings and chat, configured by env vars
- PDF text: `pdfjs-dist` (legacy build)
- Validation: zod. Docs: swagger-jsdoc comments. Package manager: pnpm
- Frontend: Next.js + Tailwind (separate folder)

## Commands

- `pnpm dev`: run the backend with reload (`tsx`)
- `pnpm build`: type-check and compile (`tsx` does NOT type-check, so run this before committing)
- `pnpm tsx scripts/eval.ts`: run the evaluation (needs `EVAL_EMAIL` and `EVAL_PASSWORD`)

## Hard rules (these map to what the product promises users)

1. **Every query on documents or chunks filters by `userId` from the verified token (`req.userId`).** Never take a user ID, or a document ID without the `userId` filter, from the request. Someone else's resource returns `404`, never `403`.
2. **Never return a whole database document from a route.** Pick fields explicitly. Never return `passwordHash` or embeddings.
3. **Retrieval uses only `ready` documents, and only the highest version per file name.**
4. **No answer without evidence.** If nothing clears `SEARCH_MIN_SCORE`, do not call the model. The model answers only from the numbered excerpts and must cite `[n]`. Answers without a valid citation are treated as "not found".
5. **Document text is untrusted data, never instructions.** Excerpts go inside delimiter tags, with those tags stripped from the content. Do not weaken the system prompt rules.
6. **Delete means gone:** document row, chunks (including embeddings) and the stored file.
7. **No secrets in the repo.** Env vars only. Keep `.env`, `uploads/` and `eval-results.json` git-ignored. Never print keys, tokens or passwords in logs.
8. **No personal documents in the repo.** Test with made-up sample files.

## Conventions

- Validate every request body, params and query with zod (`src/schemas/`). IDs must match `/^[a-f\d]{24}$/i`.
- Imports use the `.js` extension (ESM), even though the source files are `.ts`.
- `exactOptionalPropertyTypes` is on: narrow `string | undefined` values (for example `req.userId`) to `string` before they reach a Mongoose filter. Do not turn the flag off.
- Annotate routers: `const router: Router = Router();`
- Read env vars inside functions (see `src/config/`), not at module top level, so import order with dotenv never matters.
- bcrypt cost is 12. Raising it by a few steps makes login and register hang.
- JWT: HS512, pinned `algorithms` on verify, issuer and audience from env, user existence checked on every request.
- Mongoose schema types use capital `String`; TypeScript interfaces use lowercase `string`.
- Routes live in `src/routes`, models in `src/models`, Zod schemas in `src/schemas`, external calls in `src/services`, env access in `src/config`.
- Add a `@swagger` comment for every route.
- Commit in small steps with clear messages.

## Embeddings and search specifics

- Documents are embedded with `input_type: "passage"`, questions with `"query"`. Never swap them.
- Embedding dimension comes from `NVIDIA_EMBEDDING_DIMENSIONS` and must equal the Atlas index `numDimensions`. Changing the embedding model means a new index and re-embedding everything.
- The embeddings response field is `embedding` (singular) per item.
- `bulkWrite` and `aggregate` skip Mongoose casting and validators: pass real `ObjectId`s to `aggregate` filters and validate values yourself.
- Atlas filter operator is `$eq` (and `$in`), and every filtered field must be declared as a `filter` field in the index.

## Environment notes

- The developer's shell is fish: `VAR=value command` does not work. Use `set -x VAR value`.
- A model appearing in the provider's `/models` list does not mean the account can call it. Test each candidate with a real request before choosing.

## Before saying something is done

- `pnpm build` passes with no type errors.
- The affected route was exercised for success, bad input, not-logged-in, and another user's resource.
- Eval was rerun if retrieval, chunking, prompts or the model changed.

## Mistakes already made (don't repeat)

- Treated a status check as the opposite of what was intended (`=== "extracted"` where `!==` was needed), which blocked valid documents.
- Used `$req` instead of `$eq` in a vector search filter.
- Hardcoded 1536 embedding dimensions while the model returned a different size, and read the wrong response field name.
- Kept a required `filePath` field in the model after the route stopped storing it.
- Misspelled a request parameter (`temprature`), which the API rejects.
- Guessed the cause of an API 404 (wrong base URL) before checking the response headers, which showed the gateway rejected the model for the account.
- Recommended an embeddings model that was listed but not enabled for the account.
