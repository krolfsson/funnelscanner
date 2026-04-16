"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ScanStartForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<"domain" | "flows">("domain");
  const [flowUrls, setFlowUrls] = useState<string[]>(["", "", ""]);
  const [focusNotes, setFocusNotes] = useState("");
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
        body: JSON.stringify({
          url,
          mode,
          flow_urls:
            mode === "flows"
              ? flowUrls.map((v) => v.trim()).filter(Boolean)
              : undefined,
          focus_notes: focusNotes.trim() ? focusNotes.trim().slice(0, 800) : undefined,
        }),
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
      <div className="flex flex-col gap-1 text-center">
        <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
          Scan setup
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white/60 p-1 text-xs font-medium text-slate-700">
          <button
            type="button"
            onClick={() => setMode("domain")}
            className={`rounded-lg px-2.5 py-1.5 transition ${
              mode === "domain"
                ? "bg-brand-soft text-brand-dark shadow-sm"
                : "hover:bg-slate-100"
            }`}
            disabled={loading}
          >
            Domain scan
          </button>
          <button
            type="button"
            onClick={() => setMode("flows")}
            className={`rounded-lg px-2.5 py-1.5 transition ${
              mode === "flows"
                ? "bg-brand-soft text-brand-dark shadow-sm"
                : "hover:bg-slate-100"
            }`}
            disabled={loading}
          >
            Specific flows
          </button>
        </div>
        <input
          type="text"
          name="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={
            mode === "domain" ? "yoursite.com or https://…" : "Main domain (for context, e.g. brand.com)"
          }
          autoComplete="url"
          disabled={loading}
          className="min-h-11 flex-1 rounded-xl border border-slate-300 bg-white/85 px-4 text-[15px] text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
        />
        {mode === "flows" ? (
          <div className="space-y-2">
            <p className="text-center text-[11px] font-semibold uppercase tracking-wide text-foreground/60">
              Key flow URLs (1–3)
            </p>
            <div className="space-y-2">
              {flowUrls.map((val, idx) => (
                <input
                  key={idx}
                  type="text"
                  value={val}
                  onChange={(e) =>
                    setFlowUrls((cur) => cur.map((x, i) => (i === idx ? e.target.value : x)))
                  }
                  placeholder={
                    idx === 0
                      ? "Step 1 — e.g. /signup or full URL"
                      : `Step ${idx + 1} (optional) — pricing, checkout, booking…`
                  }
                  disabled={loading}
                  className="min-h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
                />
              ))}
            </div>

            <button
              type="button"
              disabled={loading || flowUrls.length >= 8}
              onClick={() => setFlowUrls((cur) => [...cur, ""])}
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + Add another step
            </button>

            <p className="text-center text-[11px] leading-relaxed text-foreground/50">
              We always scrape these URLs in order — ideal for signup, pricing, checkout or booking flows.
            </p>
          </div>
        ) : null}
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="focus-notes"
            className="text-center text-[11px] font-semibold uppercase tracking-wide text-foreground/60"
          >
            Focus (optional)
          </label>
          <textarea
            id="focus-notes"
            name="focus_notes"
            value={focusNotes}
            onChange={(e) => setFocusNotes(e.target.value)}
            placeholder="1–2 sentences: e.g. “We sell B2B SaaS — stress the trial signup flow and pricing page.”"
            maxLength={800}
            rows={3}
            disabled={loading}
            className="min-h-[5.5rem] w-full resize-y rounded-xl border border-slate-300 bg-white/85 px-3 py-2 text-sm leading-relaxed text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
          />
          <p className="text-center text-[11px] leading-relaxed text-foreground/50">
            We use this to bias the crawl + AI review (checkout paths, lead forms, specific campaigns, etc.).
          </p>
        </div>
        <button
          type="submit"
          disabled={
            loading ||
            !url.trim() ||
            (mode === "flows" && !flowUrls.some((v) => v.trim().length > 0))
          }
          className="min-h-12 w-full shrink-0 rounded-xl bg-brand px-7 text-[16px] font-semibold text-white transition hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100 cta-glow"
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
