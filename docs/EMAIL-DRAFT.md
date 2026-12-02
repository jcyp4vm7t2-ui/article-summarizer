# Email draft (NOT sent. Fill in the three links, then send it yourself.)

**To:** j@greedy.studio
**Subject:** AI Builder - Rebecca Haguy

Hi,

Here is my submission for the AI Builder test project.

- Live app: https://article-summarizer-iota.vercel.app
- GitHub repo: <GITHUB URL>
- Loom (2 min): <LOOM URL>

What it does: you paste a URL, a server route fetches the page and summarizes it with Google Gemini (free tier), and the URL and summary are saved in Supabase Postgres. The home page lists every saved summary, read from Supabase, so they persist after a refresh. All keys are server-side environment variables, and the table has RLS on with server-only inserts.

I set up the database with the Supabase MCP and checked the deployment with the Vercel MCP from Claude Code. The steps are in docs/SETUP-LOG.md in the repo. The README covers the architecture, and the Loom covers the data flow and what I would change at 100x traffic.

Thanks for your time. Happy to answer any questions.

Best,
Rebecca Haguy
