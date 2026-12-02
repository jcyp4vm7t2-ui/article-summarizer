import { getSupabase } from "@/lib/supabase";
import SummarizeForm from "./SummarizeForm";

// Always read fresh data from Supabase on each request (no build-time caching).
export const dynamic = "force-dynamic";

export default async function Home() {
  const { data, error } = await getSupabase()
    .from("summaries")
    .select("id, url, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <main>
      <h1>Article Summarizer</h1>
      <SummarizeForm />
      <h2>Saved summaries</h2>
      {error && <p role="alert">Could not load summaries.</p>}
      {!error && data?.length === 0 && <p>Nothing yet. Paste a URL above.</p>}
      <ul>
        {data?.map((row) => (
          <li key={row.id}>
            <a href={row.url} target="_blank" rel="noopener noreferrer">
              {row.url}
            </a>
            <p>{row.summary}</p>
            <small>{new Date(row.created_at).toISOString()}</small>
          </li>
        ))}
      </ul>
    </main>
  );
}
