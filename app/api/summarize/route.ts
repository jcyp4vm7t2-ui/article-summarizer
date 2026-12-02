import { NextResponse } from "next/server";
import { AppError } from "@/lib/errors";
import { fetchPageText } from "@/lib/fetchPage";
import { summarize } from "@/lib/gemini";
import { getSupabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const raw = body?.url;
    if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048) {
      throw new AppError("INVALID_URL", 400, "Please enter a URL.");
    }

    // 1) fetch the page (SSRF-safe, size/time capped)
    const page = await fetchPageText(raw);
    // 2) ask the LLM (key stays on the server)
    const summary = await summarize(page.text);
    // 3) save with the server-only service key (RLS blocks everyone else)
    const { data, error } = await getSupabase()
      .from("summaries")
      .insert({ url: page.url, summary })
      .select("id, url, summary, created_at")
      .single();
    if (error) {
      console.error("Supabase insert failed", error);
      throw new AppError("DB_ERROR", 500, "Could not save the summary. Please try again.");
    }
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    if (err instanceof AppError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    console.error("Unexpected error", err);
    return NextResponse.json({ error: "Something went wrong.", code: "INTERNAL" }, { status: 500 });
  }
}
