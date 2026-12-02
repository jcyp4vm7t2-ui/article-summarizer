# Architecture

Picture: [architecture.svg](architecture.svg)

```mermaid
flowchart LR
  B[Browser] -- "1. POST /api/summarize {url}" --> R[Vercel route handler]
  R -- "2. fetch page (SSRF-checked)" --> W[Target website]
  R -- "3. generateContent (API key)" --> G[Gemini API]
  R -- "4. insert (service key)" --> S[(Supabase Postgres<br/>RLS on)]
  B -- "5. GET /" --> P[Vercel server component]
  P -- "6. select latest 100" --> S
  P -- "7. HTML list" --> B
```

## Components
1. **Browser**: a form (one client component) and the rendered list. Holds no secrets.
2. **Next.js on Vercel**: one server component (`app/page.tsx`) for reading, one route handler (`/api/summarize`) for writing.
3. **Target website**: fetched by the server, not the browser.
4. **Gemini API**: turns page text into a short summary.
5. **Supabase Postgres**: the single source of truth. RLS on, no policies.

## Data flow: saving
1. User submits a URL. Browser POSTs it to our own route.
2. Route validates it, blocks private addresses, downloads the page (8s timeout, stops reading at 3 MB), strips HTML to text (cut off at 60k chars, so very long pages still work).
3. Route sends the text to Gemini with a "summarize only" system prompt.
4. Route inserts `{url, summary}` with the service key. Browser then calls `router.refresh()`.

## Data flow: reading
Every request to `/` runs `app/page.tsx` on the server, which selects the latest 100 rows and returns HTML. Nothing is cached in the browser, so a refresh always shows saved data.

## Security model
- Keys live only in Vercel/`.env.local` server env vars.
- RLS on and nothing granted to `anon`/`authenticated`: the public Supabase keys are useless against this table.
- The service key is used only in `lib/supabase.ts` (`server-only`).
- Why a server route instead of calling from the browser: it hides keys, lets us validate and cap input, and lets us block SSRF.

## What I would change at 100x traffic
1. **Protect the front door.** Rate limit per IP (Vercel Firewall or Upstash Redis) and add bot protection. Today anyone can burn the free LLM quota.
2. **Stop making users wait.** Summaries take seconds. Insert a row as `pending`, return at once, and do fetch + LLM in a background queue (Supabase Queues, Inngest, or Vercel Queues). The page polls or subscribes for the result.
3. **Cache and dedupe.** Unique index on a normalized URL (or content hash). Same URL twice returns the saved summary and costs zero LLM calls.
4. **Real LLM capacity.** Move off the free tier, add retries with backoff, a fallback model, and spend alerts. The 429 path becomes "queued", not an error.
5. **Scale reads.** Cursor pagination instead of "latest 100". Cache the list (ISR with `revalidateTag` on insert) so most views never hit the database. Add read replicas only if still needed. supabase-js uses the HTTP API, so connection counts are not the first problem.
6. **Harden the fetcher.** Run fetching in a separate small service behind an egress proxy with an allow/deny list, and pin the resolved IP to close the DNS-rebinding gap. Use a headless browser for JavaScript-only pages.
7. **Users and ownership.** Add auth, a `user_id` column, and real RLS policies (`user_id = auth.uid()`) so users see their own rows.
8. **Observability.** Structured logs, error tracking, and metrics for latency, queue depth, LLM errors and cost per summary.
