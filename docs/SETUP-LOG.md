# Setup log (what to do, and what to say about it)

Be honest in the video: record what you actually ran. Tick each box as you go and delete steps you skipped.

An **MCP server** is a plug-in that gives Claude Code extra tools. Instead of me clicking around the Supabase dashboard, Claude calls "create table" on Supabase directly, and I approve each call.

## 0. Prerequisites (you)
- [ ] Install Node.js 20+ (https://nodejs.org) and Claude Code.
- [ ] Make free accounts: GitHub, Vercel (Hobby), Supabase, Google AI Studio.
- [ ] Create an empty Supabase project (dashboard, "New project"). Note its **project ref** (the id in the URL).

## 1. Connect the MCP servers to Claude Code
Run in a normal terminal (not inside Claude). URLs are from the vendors' docs as I know them; confirm on the Supabase and Vercel MCP docs pages if a command fails.

```bash
claude mcp add --transport http supabase "https://mcp.supabase.com/mcp?project_ref=YOUR_PROJECT_REF"
```
```bash
claude mcp add --transport http vercel https://mcp.vercel.com
```
Then start `claude` in the project folder, type `/mcp`, choose each server and complete the browser login (OAuth). No keys are pasted anywhere.

- Why `project_ref`: limits the Supabase MCP to this one project so it can't touch others.
- Safety talking point: MCP results can contain untrusted text, so approve tool calls one by one and keep the Supabase MCP on a throwaway project.

- [ ] Both show "connected" in `/mcp`.

## 1b. IMPORTANT: use a dedicated Supabase project
When I checked the connected account, the only Supabase project was an existing app with real personal data. I did not touch it. Create a NEW project named `article-summarizer` (dashboard, "New project", free plan) and use only that one. The Supabase MCP is account-wide unless scoped, so ideally re-add it scoped to the new project (step 1 command with the new `project_ref`).

## 2. Create the table and lock it down (Supabase MCP)
Prompt for Claude Code:
> Using the Supabase MCP, apply the migration in `supabase/migrations/0001_summaries.sql`. Then list tables and run the security advisors. Confirm RLS is enabled on `public.summaries` and that there are no policies.

Expect these tools: `apply_migration`, `list_tables`, `get_advisors`. (Tool names can change; `/mcp` shows the current list.)
- [ ] RLS on, no policies, advisors clean.
- Fallback with no MCP: paste the SQL file into Supabase dashboard, SQL Editor, Run.

## 3. Add keys (you, never in chat)
1. Google AI Studio, "Get API key", copy it.
2. Supabase dashboard, Project Settings, API: copy the Project URL and the service_role (or secret) key.
3. In the project folder: `cp .env.example .env.local`, open `.env.local` in an editor, paste the three values, save.
- [ ] `git status` does not list `.env.local` (it is git-ignored).

## 4. Run and test locally
```bash
npm install
npm run dev
```
Try: a real article URL (works), `hello` (bad URL error), `http://localhost:3000` (blocked), a huge page (too long). Refresh to see rows persist.

## 5. GitHub
```bash
git init && git add . && git commit -m "Article summarizer"
```
Create an empty public repo on GitHub, then follow its "push an existing repository" commands.

## 6. Deploy to Vercel
- Dashboard, "Add New Project", import the GitHub repo, framework Next.js is auto-detected.
- Before deploying: Settings, Environment Variables, add `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (and optionally `GEMINI_MODEL`) for Production. Do not make them public.
- Deploy, open the URL, test, refresh.
- [ ] Live URL works. Paste it into README.

## 7. Use the Vercel MCP to check it
Prompt:
> Using the Vercel MCP, find my `article-summarizer` project, show the latest deployment status, and pull recent runtime logs for `/api/summarize`.

That is the story for the video: Supabase MCP built and secured the database, Vercel MCP verified the deployment and read logs when something broke.
- [ ] Note one real thing the MCP showed you.

## 8. Final checks
- [ ] In browser DevTools, Network tab: only calls to your own domain, no keys in any response.
- [ ] Vercel logs show no secrets.
- [ ] Repo contains README, CLAUDE.md, `.env.example`, no `.env.local`.
