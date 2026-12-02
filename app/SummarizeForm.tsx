"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export default function SummarizeForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/summarize", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setUrl("");
      router.refresh(); // re-runs the server component, which re-reads Supabase
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <input
        type="url"
        required
        placeholder="https://example.com/article"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        disabled={busy}
        size={50}
      />{" "}
      <button type="submit" disabled={busy}>
        {busy ? "Summarizing..." : "Summarize"}
      </button>
      {error && <p role="alert">Error: {error}</p>}
    </form>
  );
}
