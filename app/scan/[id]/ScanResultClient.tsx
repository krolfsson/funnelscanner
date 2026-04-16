"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { heuristicFunnelScores } from "@/lib/scorecard-heuristic";
import { deriveSpecialistFocus } from "@/lib/specialist-focus";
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

function StepCheckbox({ state }: { state: "done" | "active" | "todo" }) {
  const base =
    "mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border text-[11px] leading-none";
  if (state === "todo") {
    return <span className={`${base} border-slate-300 bg-white`} aria-hidden="true" />;
  }
  return (
    <span
      className={`${base} border-brand-muted bg-brand-soft text-brand-dark ${
        state === "active" ? "ring-2 ring-brand-muted/70 ring-offset-1 ring-offset-white" : ""
      }`}
      aria-hidden="true"
    >
      ✓
    </span>
  );
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function to10(score01: number): number {
  return clamp(Math.round(score01), 0, 10);
}

function SpecialistBullets({ items }: { items: string[] }) {
  const lines = items.filter(Boolean).slice(0, 4);
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

function SpecialistCard({
  title,
  score,
  preview,
  locked,
  pills,
}: {
  title: string;
  score: number;
  preview: React.ReactNode;
  locked: boolean;
  pills: string[];
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pills.map((p) => (
              <span
                key={p}
                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Score</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-slate-900">
            {to10(score)}
            <span className="text-sm text-slate-500">/10</span>
          </p>
          {locked ? (
            <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              In full report
            </span>
          ) : null}
        </div>
      </div>
      <div className="mt-4 text-sm text-slate-700">{blurWrap(!locked, preview)}</div>
    </div>
  );
}

function Accordion({
  title,
  subtitle,
  defaultOpen = false,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-card">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-start justify-between gap-4 px-6 py-5 text-left"
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          {subtitle ? <p className="mt-1 text-xs text-slate-600">{subtitle}</p> : null}
        </div>
        <span className="mt-0.5 shrink-0 text-sm font-semibold text-slate-600">{open ? "–" : "+"}</span>
      </button>
      {open ? <div className="border-t border-slate-200 px-6 py-6">{children}</div> : null}
    </div>
  );
}

const PROGRESS_STEPS: ProgressStep[] = [
  {
    key: "crawl",
    label: "Reading your site",
    detail: "We gather the pages we can see so nothing important is skipped.",
  },
  {
    key: "structure",
    label: "Making sense of each page",
    detail: "Each URL gets a simple label — what it’s for, and where it sits in the journey.",
  },
  {
    key: "audit",
    label: "Spotting patterns",
    detail: "We look at how the story holds together from first visit to repeat visit.",
  },
  {
    key: "map",
    label: "Following the journey",
    detail: "We connect what people see on the site to what usually happens next (email, ads, on-site).",
  },
  {
    key: "rank",
    label: "Picking what to fix first",
    detail: "We stack ideas by what likely moves the needle vs. how heavy the lift is.",
  },
  {
    key: "ready",
    label: "Your page is ready",
    detail: "You get a clear snapshot now; the deepest notes stay behind the paywall until you unlock.",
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
  const demoUnlock =
    Boolean(scan?.url && /siftiotest/i.test(scan.url)) ||
    Boolean(scan?.flow_urls?.some((u) => /siftiotest/i.test(u)));
  const paid = Boolean(scan?.paid) || devUnlock || demoUnlock;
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

  const seoScore = (() => {
    const rows = scan?.classifications ?? [];
    if (!rows.length) return 5;
    const pct = (n: number) => n / rows.length;
    const meta = rows.filter((r) => r.data.seo_basics?.has_meta_description).length;
    const og = rows.filter((r) => r.data.seo_basics?.has_og_tags).length;
    const h1 = rows.filter((r) => r.data.seo_basics?.has_h1).length;
    const avg = (pct(meta) + pct(og) + pct(h1)) / 3;
    return clamp(3 + avg * 7, 0, 10);
  })();

  const specialistScores = funnelScores
    ? {
        cro: clamp((funnelScores.conversion + funnelScores.consideration) / 2, 0, 10),
        crm: clamp(funnelScores.retention, 0, 10),
        seo: seoScore,
        content: clamp((funnelScores.awareness + funnelScores.consideration) / 2, 0, 10),
        business: clamp(funnelScores.overall / 10, 0, 10),
      }
    : null;

  const specialistFocus =
    scan && scan.funnel_analysis && specialistScores
      ? scan.specialist_focus ?? deriveSpecialistFocus(scan)
      : null;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <header className="border-b border-slate-200 pb-6 sm:pb-8">
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Scan · live
            </span>
            {scan?.url ? (
              <h1 className="min-w-0 max-w-full break-all text-left text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                {scan.url}
              </h1>
            ) : (
              <h1 className="text-left text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                Running scan…
              </h1>
            )}
          </div>
          {scan?.pages_found != null ? (
            <p className="shrink-0 text-sm text-slate-600">{scan.pages_found} URLs in this run</p>
          ) : null}
        </div>
      </header>

      {loading ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
          <p className="mb-3 text-sm font-semibold text-slate-800">{status.phaseLabel}</p>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out animate-progress-pulse"
              style={{ width: `${Math.max(5, status.progress)}%` }}
            />
          </div>
          <div className="mt-6 space-y-3">
            {PROGRESS_STEPS.map((step) => {
              const st = stepState(activeKey, step.key);
              return (
                <div key={step.key} className="flex gap-3">
                  <div className="w-6">
                    <StepCheckbox state={st} />
                  </div>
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
            Most sites finish in about a minute or two.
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

          {scan.funnel_analysis && specialistScores && specialistFocus ? (
            <section className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">The journey</p>
                      <p className="mt-1 text-xs text-slate-600">
                        {paid
                          ? "Everything below is open — same scores, full detail."
                          : "You see the shape of the journey now; the deepest notes unlock later."}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Whole picture</p>
                      <p className="mt-1 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
                        {scan.funnel_analysis.overall_score}
                        <span className="text-sm text-slate-500">/100</span>
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    {[
                      { k: "Getting found", v: scan.funnel_analysis.awareness.score },
                      { k: "Choosing", v: scan.funnel_analysis.consideration.score },
                      { k: "Buying", v: scan.funnel_analysis.conversion.score },
                      { k: "Coming back", v: scan.funnel_analysis.retention.score },
                    ].map((x) => (
                      <div key={x.k} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-600">{x.k}</p>
                        <p className="mt-0.5 font-semibold tabular-nums text-slate-900">
                          {x.v}/10
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Five angles</p>
                      <p className="mt-1 text-xs text-slate-600">
                        {paid
                          ? "Each box is a few concrete tweaks, not jargon."
                          : "We open one angle for free; the rest come with the full report."}
                      </p>
                    </div>
                    {!paid ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                        1 free · 4 in full report
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    {[
                      { k: "Checkout", v: specialistScores.cro },
                      { k: "Email", v: specialistScores.crm },
                      { k: "Search", v: specialistScores.seo },
                      { k: "Story", v: specialistScores.content },
                      { k: "Next steps", v: specialistScores.business },
                    ].map((x) => (
                      <div key={x.k} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <p className="text-xs font-semibold text-slate-600">{x.k}</p>
                        <p className="mt-0.5 font-semibold tabular-nums text-slate-900">
                          {to10(x.v)}/10
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SpecialistCard
                  title="Checkout & conversion"
                  score={specialistScores.cro}
                  locked={false}
                  pills={["Forms", "Buttons", "Trust"]}
                  preview={
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                      <SpecialistBullets items={specialistFocus.cro} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="Email & coming back"
                  score={specialistScores.crm}
                  locked={!paid}
                  pills={["Follow-up", "Rhythm", "Loyalty"]}
                  preview={
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                      <SpecialistBullets items={specialistFocus.crm} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="Search & snippets"
                  score={specialistScores.seo}
                  locked={!paid}
                  pills={["Titles", "Previews", "Headings"]}
                  preview={
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                      <SpecialistBullets items={specialistFocus.seo} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="Words & story"
                  score={specialistScores.content}
                  locked={!paid}
                  pills={["Clarity", "Proof", "Promise"]}
                  preview={
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                      <SpecialistBullets items={specialistFocus.content} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="What to do first"
                  score={specialistScores.business}
                  locked={!paid}
                  pills={["Big wins", "Quick fixes", "Order"]}
                  preview={
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-3">
                      <SpecialistBullets items={specialistFocus.business} />
                    </div>
                  }
                />
              </div>
            </section>
          ) : null}

          {!paid && socialLabels(scan.social_links).length ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Social profiles we spotted</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Short take on tone, CTAs, and how people move — ships with the full report.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {socialLabels(scan.social_links).map((l) => (
                    <Pill key={l}>{l}</Pill>
                  ))}
                  <Pill tone="warn">Full report</Pill>
                </div>
              </div>
            </section>
          ) : null}

          {!paid ? (
            <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">More in the full report</p>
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
            <section className="space-y-4">
              <Accordion
                title="Funnel audit · details"
                subtitle="Open sections show everything; blurred parts ship with the full report."
              >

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
                      Full report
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
                      Full report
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
                      Full report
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
                        {blurWrap(
                          false,
                          <div className="flex flex-wrap gap-2">
                            <Pill>Welcome</Pill>
                            <Pill>Abandoned cart</Pill>
                            <Pill>Post‑purchase</Pill>
                            <Pill>Retargeting</Pill>
                          </div>
                        )}
                      </div>
                    ) : null}
                  </div>
                  {!paid ? (
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      Full report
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
                      Full report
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
              </Accordion>
            </section>
          ) : null}

          <Accordion
            title="Per URL · LLM tags"
            subtitle="All classified pages from the crawl."
            defaultOpen={false}
          >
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
          </Accordion>
        </>
      ) : null}

      <footer className="border-t border-slate-200 pt-8 text-center" />
    </div>
  );
}
