# Article Summarizer

Paste a URL. The server fetches the page, summarizes it with Google Gemini (free tier), and stores the URL and summary in Supabase. The page lists every saved summary and survives a refresh.

**Live app:** https://article-summarizer-iota.vercel.app

## Stack (all free tiers)
| Part | Choice | Why |
|---|---|---|
| App + API | Next.js App Router on Vercel Hobby | One repo, one deploy, server routes keep keys private |
| LLM | Google Gemini API (`gemini-3.5-flash-lite`) | Free key from Google AI Studio |
| Database | Supabase Postgres | Free tier, SQL, Row Level Security |

## Architecture
See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/architecture.svg](docs/architecture.svg).

```
Browser --POST /api/summarize--> Vercel route --fetch--> target website
                                      |--generateContent--> Gemini
                                      |--insert (service key)--> Supabase (RLS on)
Browser --GET /--> Vercel server component --select--> Supabase --> HTML list
```

The browser only ever talks to our own Vercel app. It never sees a key and never talks to Supabase or Gemini.

## Run locally
1. `npm install`
2. `cp .env.example .env.local` and fill in the three values yourself (see below).
3. Run `supabase/migrations/0001_summaries.sql` in Supabase (SQL editor, or via the Supabase MCP, see [docs/SETUP-LOG.md](docs/SETUP-LOG.md)).
4. `npm run dev` and open http://localhost:3000

### Environment variables (server only)
| Name | Where to get it |
|---|---|
| `GEMINI_API_KEY` | https://aistudio.google.com/apikey |
| `SUPABASE_URL` | Supabase dashboard, Project Settings, API |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page: service_role / secret key |
| `GEMINI_MODEL` (optional) | Defaults to `gemini-3.5-flash-lite` |

Locally they go in `.env.local` (git-ignored). On Vercel they go in Project Settings, Environment Variables. None use `NEXT_PUBLIC_`, so Next.js never ships them to the browser.

## Security
- **RLS is on** for `public.summaries` with **no policies**, and all privileges are revoked from `anon` and `authenticated`. Nobody using the public API keys can read or write the table.
- **Server-only access.** Both the insert and the list query run in server code using the service key, which bypasses RLS by design. `lib/supabase.ts` imports `server-only`, so the build fails if a client component imports it.
- **SSRF protection.** The fetcher allows only http(s), resolves DNS, blocks private/loopback/link-local addresses, and re-checks every redirect.
- **Prompt injection.** Page text is wrapped as untrusted data; the model is told to only summarize. Output is rendered as plain text by React, not HTML.

## Error handling
| Case | Result |
|---|---|
| Bad URL / not http(s) | 400 "doesn't look like a valid URL" |
| Private or local address | 400 "not allowed" |
| Page unreachable or slow (8s cap) | 502 |
| Not HTML/text | 415 |
| Huge page (over 3 MB download or about 60k characters of text) | Not an error: the download stops early and only the first 60k characters of text are summarized |
| Almost no text (JS-only page) | 422 |
| Gemini free-tier rate limit | 429 "wait a minute and try again" |
| Other Gemini failure | 502, details logged server-side only |
| Database failure | 500 |

## MCP servers used
Supabase MCP (create table, apply the migration, check RLS and advisors) and Vercel MCP (inspect project, deployments, logs), both from Claude Code. Exact commands and what each did: [docs/SETUP-LOG.md](docs/SETUP-LOG.md).

## Known limits
No rate limiting on the public endpoint, so anyone can spend the free Gemini quota. List is capped at the latest 100. See the "100x traffic" section in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
