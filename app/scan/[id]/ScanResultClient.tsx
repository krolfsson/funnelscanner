"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { heuristicFunnelScores } from "@/lib/scorecard-heuristic";
import type { ScanRecord } from "@/lib/scan-types";
import { ScorecardPreview } from "./ScorecardPreview";

type StatusPayload = {
  id: string;
  status: ScanRecord["status"];
  progress: number;
  phaseLabel: string;
  pages_found?: number;
  error?: string;
};

function socialLabels(links: ScanRecord["social_links"]): string[] {
  if (!links) return [];
  const out: string[] = [];
  if (links.tiktok) out.push("TikTok");
  if (links.instagram) out.push("Instagram");
  if (links.facebook) out.push("Facebook");
  if (links.linkedin) out.push("LinkedIn");
  return out;
}

type ProgressStep = {
  key: "crawl" | "structure" | "audit" | "map" | "rank" | "ready";
  label: string;
  detail: string;
};

const PROGRESS_STEPS: ProgressStep[] = [
  {
    key: "crawl",
    label: "Crawl site",
    detail: "Discover pages + pull readable content",
  },
  {
    key: "structure",
    label: "AI structuring",
    detail: "Classify every page into funnel stages + page types",
  },
  {
    key: "audit",
    label: "Funnel + SEO audit",
    detail:
      "Two AI analysts compare notes (OpenAI ↔ Claude), then OpenAI judges the final 3-sentence executive summary",
  },
  {
    key: "map",
    label: "Communication map",
    detail:
      "Map pages to flows, then two AI analysts cross-check each other (OpenAI ↔ Claude) before the final judge summary",
  },
  {
    key: "rank",
    label: "Rank low-hanging wins",
    detail:
      "Impact × effort prioritization, then OpenAI ↔ Claude debate and OpenAI judges the final teaser",
  },
  {
    key: "ready",
    label: "Report ready",
    detail: "Preview is live (and the full report unlocks after payment)",
  },
];

function activeStepKey(status: StatusPayload["status"]): ProgressStep["key"] {
  switch (status) {
    case "pending":
      return "crawl";
    case "crawling":
      return "crawl";
    case "classifying":
      return "structure";
    case "analyzing":
      return "audit";
    case "mapping":
      return "map";
    case "prioritizing":
      return "rank";
    case "complete":
      return "ready";
    case "failed":
      return "crawl";
    default:
      return "crawl";
  }
}

function stepState(
  active: ProgressStep["key"],
  key: ProgressStep["key"]
): "done" | "active" | "todo" {
  const order = PROGRESS_STEPS.map((s) => s.key);
  const a = order.indexOf(active);
  const i = order.indexOf(key);
  if (i < 0 || a < 0) return "todo";
  if (i < a) return "done";
  if (i === a) return "active";
  return "todo";
}

function blurWrap(paid: boolean, children: React.ReactNode) {
  if (paid) return <>{children}</>;
  return (
    <div className="relative overflow-hidden">
      <div className="select-none blur-[8px]">{children}</div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-white/70 to-white" />
    </div>
  );
}

function Pill({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "money" | "warn" | "success";
}) {
  const cls =
    tone === "money"
      ? "border-brand-muted bg-brand-soft text-brand-dark"
      : tone === "warn"
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : tone === "success"
          ? "border-slate-200 bg-slate-50 text-slate-800"
          : "border-slate-200 bg-white text-slate-700";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${cls}`}>
      {children}
    </span>
  );
}

function impactTone(impact?: string): "money" | "warn" | "neutral" {
  if (impact === "high") return "money";
  if (impact === "medium") return "warn";
  return "neutral";
}

export function ScanResultClient() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const terminalRef = useRef(false);

  const fetchStatus = useCallback(async () => {
    if (!id || terminalRef.current) return;
    const res = await fetch(`/api/scan/${id}/status`);
    if (!res.ok) {
      setPollError("No scan for that id — bad link or it was already wiped from memory.");
      return;
    }
    const data = (await res.json()) as StatusPayload;
    setPollError(null);
    setStatus(data);
    if (data.status === "complete" || data.status === "failed") {
      terminalRef.current = true;
      const full = await fetch(`/api/scan/${id}`);
      if (full.ok) {
        setScan((await full.json()) as ScanRecord);
      }
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    terminalRef.current = false;
    void fetchStatus();
    const t = setInterval(() => void fetchStatus(), 1600);
    return () => clearInterval(t);
  }, [id, fetchStatus]);

  if (!id) {
    return <p className="text-slate-500">Invalid id in the URL.</p>;
  }

  if (pollError) {
    return (
      <div className="mx-auto max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-card">
        <p className="text-sm font-medium text-red-600">{pollError}</p>
        <Link
          href="/"
          className="inline-flex text-sm font-semibold text-brand transition hover:text-brand-hover"
        >
          ← Back home
        </Link>
      </div>
    );
  }

  if (!status) {
    return (
      <p className="text-center text-sm text-slate-500">
        Loading status…
      </p>
    );
  }

  const loading = status.status !== "complete" && status.status !== "failed";
  const activeKey = activeStepKey(status.status);

  const devUnlock =
    process.env.NODE_ENV !== "production" &&
    (searchParams?.get("unlock") === "1" || searchParams?.get("paid") === "1");
  const paid = Boolean(scan?.paid) || devUnlock;
  const funnelScores = scan?.funnel_analysis
    ? {
        overall: scan.funnel_analysis.overall_score,
        awareness: scan.funnel_analysis.awareness.score,
        consideration: scan.funnel_analysis.consideration.score,
        conversion: scan.funnel_analysis.conversion.score,
        retention: scan.funnel_analysis.retention.score,
      }
    : scan?.classifications
      ? heuristicFunnelScores(scan.classifications)
      : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="border-b border-slate-200 pb-8 text-center sm:text-left">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Scan · live
        </p>
        {scan?.url ? (
          <h1 className="mt-2 break-all text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
            {scan.url}
          </h1>
        ) : (
          <h1 className="mt-2 text-xl font-semibold text-slate-900 sm:text-2xl">Running scan…</h1>
        )}
        {scan?.pages_found != null ? (
          <p className="mt-2 text-sm text-slate-600">
            {scan.pages_found} URLs in this run
          </p>
        ) : null}
      </header>

      {loading ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
          <p className="mb-3 text-sm font-semibold text-slate-800">{status.phaseLabel}</p>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
              style={{ width: `${Math.max(5, status.progress)}%` }}
            />
          </div>
          <div className="mt-6 space-y-3">
            {PROGRESS_STEPS.map((step) => {
              const st = stepState(activeKey, step.key);
              const icon =
                st === "done" ? "✅" : st === "active" ? "⏳" : "○";
              return (
                <div key={step.key} className="flex gap-3">
                  <div className="mt-0.5 w-6 text-center text-sm">{icon}</div>
                  <div className="min-w-0">
                    <p
                      className={
                        st === "active"
                          ? "text-sm font-semibold text-slate-900"
                          : st === "done"
                            ? "text-sm font-medium text-slate-800"
                            : "text-sm font-medium text-slate-500"
                      }
                    >
                      {step.label}
                    </p>
                    <p
                      className={
                        st === "active"
                          ? "mt-0.5 text-xs text-slate-600"
                          : "mt-0.5 text-xs text-slate-500"
                      }
                    >
                      {step.detail}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-slate-500">
            This usually takes ~60–120 seconds depending on site size.
          </p>
        </section>
      ) : null}

      {status.status === "failed" ? (
        <section
          className="rounded-2xl border border-red-200 bg-red-50/80 p-6 text-red-900 shadow-card"
          role="alert"
        >
          <p className="font-semibold">Pipeline failed</p>
          <p className="mt-2 font-mono text-xs leading-relaxed text-red-800/90 sm:text-sm">
            {status.error ?? scan?.error ?? "Unknown error"}
          </p>
        </section>
      ) : null}

      {status.status === "complete" && scan ? (
        <>
          {funnelScores ? <ScorecardPreview scores={funnelScores} /> : null}

          {!paid && socialLabels(scan.social_links).length ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Social media screening (locked)</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Profiles detected — we summarize positioning, CTAs, and traffic paths in the full report.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {socialLabels(scan.social_links).map((l) => (
                    <Pill key={l}>{l}</Pill>
                  ))}
                  <Pill tone="warn">Locked</Pill>
                </div>
              </div>
            </section>
          ) : null}

          {!paid ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Revenue opportunities (locked)</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Pill tone="money">High impact</Pill>
                  <Pill tone="warn">Low-hanging wins</Pill>
                  <Pill>Consultant walkthrough</Pill>
                </div>
              </div>
            </section>
          ) : null}

          {scan.funnel_analysis ? (
            <section className="space-y-6">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                Funnel content audit
              </h2>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <p className="text-sm font-semibold text-slate-900">📢 Awareness (free preview)</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Highlights + top recommendations.
                </p>

                <div className="mt-5 space-y-3">
                  {(scan.funnel_analysis.awareness.findings ?? []).slice(0, 8).map((f, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <p className="text-sm text-slate-800">{f.text}</p>
                      {f.url ? (
                        <p className="mt-2 truncate font-mono text-[11px] text-slate-500">{f.url}</p>
                      ) : null}
                    </div>
                  ))}
                </div>

                {(scan.funnel_analysis.awareness.recommendations ?? []).length ? (
                  <div className="mt-6">
                    <p className="text-sm font-semibold text-slate-900">Top recommendations</p>
                    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                      {scan.funnel_analysis.awareness.recommendations.slice(0, 3).map((r, idx) => (
                        <li key={idx}>{r}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">🎯 Consideration</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Revenue lift</Pill>
                          <Pill>Trust & proof</Pill>
                          <Pill>Decision friction</Pill>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Locked
                    </span>
                  ) : null}
                </div>

                {blurWrap(
                  paid,
                  <div className="mt-5 space-y-3">
                    {(scan.funnel_analysis.consideration.findings ?? []).slice(0, 8).map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-[11px] text-slate-500">{f.url}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">💰 Conversion</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Checkout leaks</Pill>
                          <Pill>Friction</Pill>
                          <Pill>Offer clarity</Pill>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Locked
                    </span>
                  ) : null}
                </div>

                {blurWrap(
                  paid,
                  <div className="mt-5 space-y-3">
                    {(scan.funnel_analysis.conversion.findings ?? []).slice(0, 8).map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-[11px] text-slate-500">{f.url}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">❤️ Retention</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Repeat revenue</Pill>
                          <Pill>Email capture</Pill>
                          <Pill>Loyalty hooks</Pill>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Locked
                    </span>
                  ) : null}
                </div>

                {blurWrap(
                  paid,
                  <div className="mt-5 space-y-3">
                    {(scan.funnel_analysis.retention.findings ?? []).slice(0, 8).map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-[11px] text-slate-500">{f.url}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">🗺️ Communication map</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill>Welcome</Pill>
                          <Pill>Abandoned cart</Pill>
                          <Pill>Post‑purchase</Pill>
                          <Pill>Retargeting</Pill>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Locked
                    </span>
                  ) : null}
                </div>

                {blurWrap(
                  paid,
                  <div className="mt-5 space-y-3">
                    {(scan.communication_map?.flows ?? []).slice(0, 6).map((f, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="text-sm font-semibold text-slate-900">{f.name}</p>
                        <p className="mt-1 text-sm text-slate-700">
                          Status: <span className="font-medium">{f.status}</span> · Priority:{" "}
                          <span className="font-medium">{f.priority}</span>
                        </p>
                        {f.recommendation ? (
                          <p className="mt-2 text-sm text-slate-600">{f.recommendation}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">✅ Priority actions</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">High impact</Pill>
                          <Pill tone="warn">Fast wins</Pill>
                          <Pill>Prioritized</Pill>
                        </div>
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Locked
                    </span>
                  ) : null}
                </div>

                {blurWrap(
                  paid,
                  <div className="mt-5 space-y-3">
                    {(scan.action_list?.actions ?? []).slice(0, 5).map((a) => (
                      <div key={a.rank} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-900">
                            #{a.rank} {a.action}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Pill tone={impactTone(a.impact)}>{String(a.impact).toUpperCase()} impact</Pill>
                            <Pill>{String(a.effort).toUpperCase()} effort</Pill>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-slate-700">{a.details}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {!paid ? (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-card sm:p-8">
                  <p className="text-base font-semibold text-slate-900">
                    Unlock full report
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Full analysis + communication map + prioritized action list.
                  </p>
                  <div className="mt-5">
                    <Link
                      href="/"
                      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
                    >
                      Request full report (wire Stripe next)
                    </Link>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    Payment + PDF export are next milestones.
                  </p>
                </section>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-4">
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">
              Per URL · LLM tags
            </h2>
            <ul className="space-y-3">
              {(scan.classifications ?? []).map((row) => (
                <li
                  key={row.url}
                  className="rounded-xl border border-slate-200/90 bg-white p-5 text-left shadow-sm transition hover:shadow-card"
                >
                  <p className="font-medium text-slate-900">{row.title}</p>
                  <p className="mt-1 truncate font-mono text-xs text-slate-500">{row.url}</p>
                  <p className="mt-3 text-sm text-slate-700">
                    <span className="text-slate-500">Stage</span>{" "}
                    <span className="font-medium">{row.data.funnel_stage}</span>
                    <span className="text-slate-400"> · </span>
                    <span className="text-slate-500">Type</span>{" "}
                    <span className="font-medium">{row.data.page_type}</span>
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {row.data.quality_notes}
                  </p>
                </li>
              ))}
            </ul>
            {!scan.classifications || scan.classifications.length === 0 ? (
              <p className="text-sm text-slate-500">
                Nothing went to the LLM — usually sitemap / XML / robots-only noise.
              </p>
            ) : null}
          </section>
        </>
      ) : null}

      <footer className="border-t border-slate-200 pt-8 text-center">
        <Link
          href="/"
          className="text-sm font-semibold text-brand transition hover:text-brand-hover"
        >
          New scan
        </Link>
      </footer>
    </div>
  );
}
