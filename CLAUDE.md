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

Run commands from the appropriate project directory unless explicitly stated otherwise.

- `pnpm dev`: run the backend with reload (`tsx`)
- `pnpm build`: type-check and compile (`tsx` does NOT type-check, so run this before committing)
- `pnpm tsx scripts/eval.ts`: run the evaluation (needs `EVAL_TOKEN`; optionally `EVAL_BASE_URL`)
- `pnpm setup`: install dependencies for the root, backend and frontend
- `pnpm dev` from the repository root: start the backend and frontend together using the root development script
- `pnpm build` from the repository root: build both backend and frontend
- `pnpm dev:frontend`: run the Next.js frontend independently.
- `pnpm build` from the frontend directory: build the frontend.

Do not run dependency installation repeatedly while development servers are running.

## Frontend rules

- Frontend is built with Next.js App Router, React, TypeScript and Tailwind CSS.
- Use the `app/` directory. There is no `src/` directory.
- Keep components modular and reusable.
- Use TypeScript for all components, hooks and utilities.
- Keep API communication centralized in reusable API utilities.
- Use `NEXT_PUBLIC_API_URL` for the backend API base URL.
- Never expose backend secrets, NVIDIA API keys, JWT signing secrets or database credentials through frontend environment variables.
- Handle authentication consistently and protect authenticated routes.
- Never rely on frontend filtering or route protection for authorization; the backend is the security boundary.
- Handle loading, empty, success and error states for all API-driven screens.
- Show clear feedback during PDF upload and document processing.
- Chat responses must display citations and their associated source information.
- Clearly distinguish unsupported answers from API errors.
- Ensure document versioning and deletion are reflected in the UI.
- Avoid unnecessary API calls, duplicate requests and infinite rendering loops.
- Clean up event listeners, subscriptions and other resources when components unmount.
- Maintain responsive layouts and accessible UI controls.
- Do not introduce unnecessary dependencies.
- Follow the existing frontend architecture and styling conventions before introducing new patterns.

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

## AI setup and verification

### AI tools used

Claude was used as an AI development assistant during the implementation of this project, primarily for:

- Planning the backend architecture and implementation sequence.
- Reviewing TypeScript, Express routes, Mongoose models and validation.
- Debugging integration issues involving MongoDB Atlas Vector Search and the NVIDIA API.
- Helping implement and troubleshoot PDF extraction, chunking, embeddings and RAG retrieval.
- Reviewing frontend integration and API communication.
- Suggesting tests and identifying edge cases.

### Instructions provided to AI assistants

This `CLAUDE.md` is the primary project instruction file supplied to Claude.

It defines:

- The required technology stack and project structure.
- Security and privacy requirements, especially user-level data isolation.
- Retrieval and citation requirements to prevent unsupported answers.
- TypeScript, ESM and Mongoose conventions.
- Environment variable and secret-handling rules.
- Commands that must pass before code is considered complete.
- Previously encountered implementation mistakes that must not be repeated.

AI-generated code is treated as a proposal, not as verified implementation. Existing source code, package versions, actual API responses and test results take precedence over assumptions made by an AI assistant.

### One example where AI was wrong

An AI assistant recommended an NVIDIA embedding model because it appeared in the provider's `/models` response.

However, appearing in the model list did not mean that the model was enabled for the API account being used. When the application attempted to call it, the provider returned an error similar to:

`Function not found for account`

The recommendation was therefore not usable, even though the model appeared to be available.

**How the issue was caught and corrected:**

1. Instead of trusting the model list, I tested candidate models using actual requests to the NVIDIA API.
2. I checked whether each model successfully returned an embedding.
3. I inspected the response structure and verified the actual embedding vector dimensions.
4. I used a model that the account could successfully access.
5. I ensured `NVIDIA_EMBEDDING_DIMENSIONS` and the Atlas Vector Search index matched the returned vector size.

This prevented an unavailable model and an incorrect vector dimension from becoming hidden runtime failures.

The same verification-first approach applies to AI-generated code: test API assumptions, inspect database queries, run builds and exercise affected routes before accepting a change.

## Before saying something is done

- `pnpm build` passes with no type errors.
- The affected route was exercised for success, bad input, not-logged-in, and another user's resource.
- Eval was rerun if retrieval, chunking, prompts or the model changed.
- No secrets or personal documents were introduced into the repository.
- Changes were checked against the hard rules above.

## Mistakes already made (don't repeat)

- Treated a status check as the opposite of what was intended (`=== "extracted"` where `!==` was needed), which blocked valid documents.
- Used `$req` instead of `$eq` in a vector search filter.
- Hardcoded 1536 embedding dimensions while the model returned a different size, and read the wrong response field name.
- Kept a required `filePath` field in the model after the route stopped storing it.
- Misspelled a request parameter (`temprature`), which the API rejects.
- Guessed the cause of an API 404 (wrong base URL) before checking the response headers, which showed the gateway rejected the model for the account.
- Recommended an embeddings model that was listed but not enabled for the account.# Project rules for AI assistants

Chat-with-your-documents app (RAG, built from scratch). Read this before changing code.

## Stack

- Backend: Express 5, TypeScript, ESM (`"type": "module"`), Mongoose 9 on MongoDB Atlas
- Retrieval: Atlas Vector Search (`$vectorSearch`, index `vector_index` on `chunks`)
- Models: NVIDIA hosted API (OpenAI-compatible): embeddings and chat, configured by env vars
- PDF text: `pdfjs-dist` (legacy build)
- Validation: zod. Docs: swagger-jsdoc comments. Package manager: pnpm
- Frontend: Next.js + Tailwind (separate folder)

## Commands

Run commands from the appropriate project directory unless explicitly stated otherwise.

- `pnpm dev`: run the backend with reload (`tsx`)
- `pnpm build`: type-check and compile (`tsx` does NOT type-check, so run this before committing)
- `pnpm tsx scripts/eval.ts`: run the evaluation (needs `EVAL_EMAIL` and `EVAL_PASSWORD`)
- `pnpm setup`: install dependencies for the root, backend and frontend
- `pnpm dev` from the repository root: start the backend and frontend together using the root development script
- `pnpm build` from the repository root: build both backend and frontend

Do not run dependency installation repeatedly while development servers are running.

## Hard rules (these map to what the product promises users)

1. **Strict user-level data isolation.** Every query involving documents or chunks, including document listing, retrieval, chat, access, updates and deletion, must be scoped to `userId` obtained from the verified authentication token (`req.userId`). 

Never trust a user ID supplied by the client. Never query a document or its chunks using only a document ID. Every document-specific operation must verify ownership.

Cross-user access must return `404`, never `403`. This applies to both API routes and background processing. 
Frontend filtering is not a security boundary. All ownership checks must be enforced by the backend.
2. **Never return a whole database document from a route.** Pick fields explicitly. Never return `passwordHash` or embeddings.
3. **Retrieval uses only `ready` documents, and only the highest version per file name.** Retrieval must apply both the authenticated user's ownership filter and the document version/status filters before returning chunks.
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

## User isolation testing

The application supports multiple independent user accounts.

Security must be enforced by the backend, not just by frontend filtering.

When testing isolation, use two separate accounts:

- User A: owns the uploaded document.
- User B: does not own the uploaded document.

Required tests:

1. User B cannot see User A's documents in the document list.
2. User B cannot access User A's document using its document ID.
3. User B cannot retrieve User A's document content through chat.
4. User B cannot delete or modify User A's document.
5. User A can still access and chat with their own document.
6. User B's chat retrieval must never return chunks belonging to User A.

A `404 Document not found` response is expected when User B attempts
to access User A's document.

Test both through the frontend and directly against the backend API.
Frontend visibility alone does not prove backend isolation.

Never mark isolation testing as complete until the relevant backend
API tests have passed.

## AI setup and verification

### AI tools used

Claude was used as an AI development assistant during the implementation of this project, primarily for:

- Planning the backend architecture and implementation sequence.
- Reviewing TypeScript, Express routes, Mongoose models and validation.
- Debugging integration issues involving MongoDB Atlas Vector Search and the NVIDIA API.
- Helping implement and troubleshoot PDF extraction, chunking, embeddings and RAG retrieval.
- Reviewing frontend integration and API communication.
- Suggesting tests and identifying edge cases.

### Instructions provided to AI assistants

This `CLAUDE.md` is the primary project instruction file supplied to Claude.

It defines:

- The required technology stack and project structure.
- Security and privacy requirements, especially user-level data isolation.
- Retrieval and citation requirements to prevent unsupported answers.
- TypeScript, ESM and Mongoose conventions.
- Environment variable and secret-handling rules.
- Commands that must pass before code is considered complete.
- Previously encountered implementation mistakes that must not be repeated.

AI-generated code is treated as a proposal, not as verified implementation. Existing source code, package versions, actual API responses and test results take precedence over assumptions made by an AI assistant.

### One example where AI was wrong

An AI assistant recommended an NVIDIA embedding model because it appeared in the provider's `/models` response.

However, appearing in the model list did not mean that the model was enabled for the API account being used. When the application attempted to call it, the provider returned an error similar to:

`Function not found for account`

The recommendation was therefore not usable, even though the model appeared to be available.

**How the issue was caught and corrected:**

1. Instead of trusting the model list, I tested candidate models using actual requests to the NVIDIA API.
2. I checked whether each model successfully returned an embedding.
3. I inspected the response structure and verified the actual embedding vector dimensions.
4. I used a model that the account could successfully access.
5. I ensured `NVIDIA_EMBEDDING_DIMENSIONS` and the Atlas Vector Search index matched the returned vector size.

This prevented an unavailable model and an incorrect vector dimension from becoming hidden runtime failures.

The same verification-first approach applies to AI-generated code: test API assumptions, inspect database queries, run builds and exercise affected routes before accepting a change.

## Before saying something is done

- `pnpm build` passes with no type errors.
- The affected route was exercised for success, bad input, not-logged-in, and another user's resource.
- Eval was rerun if retrieval, chunking, prompts or the model changed.
- No secrets or personal documents were introduced into the repository.
- Changes were checked against the hard rules above.
- For user isolation changes, test with two independent accounts.
- Verify cross-user access directly through backend API requests, not only through frontend visibility.
- Verify chat retrieval cannot return another user's chunks.
- Confirm that failed cross-user access does not affect the owner's resource.

## Mistakes already made (don't repeat)

- Treated a status check as the opposite of what was intended (`=== "extracted"` where `!==` was needed), which blocked valid documents.
- Used `$req` instead of `$eq` in a vector search filter.
- Hardcoded 1536 embedding dimensions while the model returned a different size, and read the wrong response field name.
- Kept a required `filePath` field in the model after the route stopped storing it.
- Misspelled a request parameter (`temprature`), which the API rejects.
- Guessed the cause of an API 404 (wrong base URL) before checking the response headers, which showed the gateway rejected the model for the account.
- Recommended an embeddings model that was listed but not enabled for the account.