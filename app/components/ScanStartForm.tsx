"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type SocialPlatform = "tiktok" | "instagram" | "facebook" | "linkedin";

type SocialMode = "none" | "select";

type SocialLinks = Partial<Record<SocialPlatform, string>>;

export function ScanStartForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [socialMode, setSocialMode] = useState<SocialMode>("none");
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({});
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
          social_links: socialMode === "none" ? undefined : socialLinks,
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
          Landing page screening
        </p>
      </div>
      <div className="flex flex-col gap-3">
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
          className="min-h-12 w-full shrink-0 rounded-lg bg-brand px-7 text-[16px] font-semibold text-white shadow-sm transition hover:bg-brand-hover active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:active:scale-100"
        >
          {loading ? "Running…" : "Run scan"}
        </button>
      </div>

      <div className="mt-1 flex flex-col gap-2">
        <div className="flex flex-col gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
            Social media screening (optional)
          </p>
          <select
            value={socialMode}
            onChange={(e) => {
              const next = e.target.value as SocialMode;
              setSocialMode(next);
              if (next === "none") {
                setSocialLinks({});
              }
            }}
            disabled={loading}
            className="min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition focus:border-brand focus:ring-[3px] disabled:opacity-60"
          >
            <option value="none">None</option>
            <option value="select">Select platforms</option>
          </select>
        </div>

        {socialMode !== "none" ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="url"
              value={socialLinks.tiktok ?? ""}
              onChange={(e) => setSocialLinks((cur) => ({ ...cur, tiktok: e.target.value }))}
              placeholder="TikTok URL (optional)"
              disabled={loading}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
            />
            <input
              type="url"
              value={socialLinks.instagram ?? ""}
              onChange={(e) => setSocialLinks((cur) => ({ ...cur, instagram: e.target.value }))}
              placeholder="Instagram URL (optional)"
              disabled={loading}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
            />
            <input
              type="url"
              value={socialLinks.facebook ?? ""}
              onChange={(e) => setSocialLinks((cur) => ({ ...cur, facebook: e.target.value }))}
              placeholder="Facebook URL (optional)"
              disabled={loading}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
            />
            <input
              type="url"
              value={socialLinks.linkedin ?? ""}
              onChange={(e) => setSocialLinks((cur) => ({ ...cur, linkedin: e.target.value }))}
              placeholder="LinkedIn URL (optional)"
              disabled={loading}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 shadow-sm outline-none ring-brand/25 transition placeholder:text-slate-400 focus:border-brand focus:ring-[3px] disabled:opacity-60"
            />
          </div>
        ) : null}
      </div>

      {error ? (
        <p className="text-center text-sm text-red-600 sm:text-left" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}
