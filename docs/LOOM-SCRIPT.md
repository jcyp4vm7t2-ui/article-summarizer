# Loom script (about 2 minutes, roughly 280 words)

Screen: have the live app, `docs/architecture.svg`, and the Supabase table editor open in tabs. Read it naturally; don't memorize it. If you run long, cut the lines in brackets.

**0:00 Intro (10s)** [show live app]
"Hi, I'm Rebecca. This is my article summarizer. You paste a URL, and it saves a short AI summary that is still there after a refresh. Let me show how it's built."

**0:10 Components (25s)** [show diagram]
"There are four parts. First, the browser. It only has a form and a list, and no secrets. Second, a Next.js app on Vercel. This is the server side. Third, the Gemini API, which writes the summary. Fourth, Supabase Postgres, which stores the data."

**0:35 Data flow (40s)** [point along arrows]
"When you submit a URL, the browser calls my own API route. The route checks the URL, downloads the page, and turns it into plain text. It sends that text to Gemini, gets a summary back, and saves the URL and summary in Supabase. When the page loads, a server component reads the saved rows from Supabase and sends back the finished HTML. The browser never talks to Gemini or Supabase, so my keys never leave the server."

**1:15 Safety and errors (15s)** [show table editor, RLS badge]
"The table has Row Level Security on, with no public access. Only my server key can write. The route also handles bad URLs, blocked private addresses, huge pages, and the free AI rate limit, with clear messages."

**1:30 How I built it (10s)** [show Claude Code]
"I used the Supabase MCP to create the table and check security, and the Vercel MCP to check the deployment and logs."

**1:40 At 100 times the traffic (20s)**
"Five changes. One: rate limit, so nobody drains the AI quota. Two: do the slow work in a background queue and show 'pending'. Three: cache by URL so the same page never costs two AI calls. Four: a paid AI plan with retries. Five: paginate and cache the list. Later, add user accounts."

**2:00 End**
"Thanks for watching. The code and the setup steps are in the README."

## Likely questions (prep, not for the video)
- Why a server route? Hides keys, lets me validate and cap input.
- Why is it safe if RLS has no policies? Service key bypasses RLS and lives only on the server; everyone else is denied.
- What if Gemini is down? User sees a clear error; nothing is saved.
- What did you not test? Be straight about it.
