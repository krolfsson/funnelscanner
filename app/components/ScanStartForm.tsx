"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ScanStartForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        id?: string;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "API rejected the request — check URL or keys");
        return;
      }
      if (!data.id) {
        setError("Response missing scan id (bug?)");
        return;
      }
      router.push(`/scan/${data.id}`);
    } catch {
      setError("Network error — try again");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
        <input
          type="text"
          name="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="yoursite.com or https://…"
          autoComplete="url"
          disabled={loading}
          className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-4 text-[15px] text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="min-h-11 shrink-0 rounded-lg bg-brand px-7 text-[15px] font-semibold text-white shadow-sm transition hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
        >
          {loading ? "Running…" : "Run scan"}
        </button>
      </div>
      {error ? (
        <p className="text-center text-sm text-red-600 sm:text-left" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
