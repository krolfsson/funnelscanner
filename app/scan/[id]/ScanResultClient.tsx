"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { heuristicFunnelScores } from "@/lib/scorecard-heuristic";
import { deriveSpecialistFocus } from "@/lib/specialist-focus";
import type { ActionItem, ScanRecord } from "@/lib/scan-types";
import { ensureTenActionsByImpact } from "@/lib/action-list-top10";
import { ScorecardPreview } from "./ScorecardPreview";
import {
  scorecardDivider,
  scorecardEyebrow,
  scorecardInset,
  scorecardShell,
} from "./scorecard-shell";

/** Same row treatment as “Every page we looked at” (list cards + hover). */
const detailListItemClass =
  "rounded-xl border border-brand/10 bg-white p-5 text-left shadow-sm transition hover:border-brand/20 hover:shadow-md";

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
  /** Extra line while this step is active — dual-model / pipeline flavor. */
  inference?: string;
};

function StepCheckbox({ state }: { state: "done" | "active" | "todo" }) {
  const base =
    "relative mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border text-[11px] leading-none";
  if (state === "todo") {
    return <span className={`${base} border-slate-300 bg-white`} aria-hidden="true" />;
  }
  return (
    <span
      className={`${base} border-brand-muted bg-brand-soft text-brand-dark ${
        state === "active"
          ? "shadow-[0_0_0_1px_rgba(34,211,238,0.35),0_0_14px_rgba(34,211,238,0.2)] ring-2 ring-accent/50 ring-offset-1 ring-offset-white"
          : ""
      }`}
      aria-hidden="true"
    >
      {state === "active" ? (
        <span className="absolute inset-0.5 rounded-[2px] bg-gradient-to-br from-accent/25 to-transparent animate-hud-pulse" />
      ) : null}
      <span className="relative z-[1]">✓</span>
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
    <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-700 marker:text-brand/50">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

function firstSharpLine(details: string, maxLen = 118): string {
  const t = details.trim().replace(/\s+/g, " ");
  if (!t) return "";
  const end = t.search(/[.!?]\s/);
  if (end !== -1) return t.slice(0, end + 1).trim();
  return t.length > maxLen ? `${t.slice(0, maxLen - 1)}…` : t;
}

function impactSharp(i: ActionItem["impact"]): string {
  if (i === "high") return "High impact";
  if (i === "medium") return "Medium impact";
  return "Lower impact";
}

function effortSharp(e: ActionItem["effort"]): string {
  if (e === "low") return "Ship fast";
  if (e === "medium") return "Some build";
  return "Big project";
}

/** Ranks 1–4 from the prioritised list — explicit # so the queue is obvious. */
function BusinessManagementRanked({ actions }: { actions: ActionItem[] }) {
  const top = ensureTenActionsByImpact(actions).slice(0, 4);
  return (
    <div className={`${scorecardInset} overflow-hidden p-0`}>
      <div className="border-b border-brand/10 bg-brand/[0.06] px-3 py-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
          Priority queue
        </p>
        <p className="mt-0.5 text-[11px] font-medium leading-snug text-slate-700">
          Ranks <span className="font-semibold text-brand">#1–#4</span> from your full 1–10 list — same order, zero ambiguity.
        </p>
      </div>
      <ol className="list-none divide-y divide-brand/[0.08] p-0">
        {top.map((a) => (
          <li key={a.rank} className="flex gap-3 px-3 py-3">
            <div className="flex w-11 shrink-0 items-start justify-end border-r border-brand/15 pr-2 pt-0.5">
              <span className="font-mono text-lg font-bold leading-none tabular-nums text-brand">#{a.rank}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-snug text-slate-900">{a.action}</p>
              <p className="mt-1 text-xs leading-snug text-slate-600">{firstSharpLine(a.details)}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded border border-brand/20 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand">
                  {impactSharp(a.impact)}
                </span>
                <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                  {effortSharp(a.effort)}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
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
    <div className={`${scorecardShell} p-5 sm:p-6`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pills.map((p) => (
              <span
                key={p}
                className="rounded-full border border-brand/15 bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-brand-dark/90"
              >
                {p}
              </span>
            ))}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className={`${scorecardEyebrow} tracking-[0.12em] text-brand/70`}>Score</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-brand">
            {to10(score)}
            <span className="text-sm font-medium text-slate-500">/10</span>
          </p>
          {locked ? (
            <span className="mt-1 inline-flex rounded-full border border-brand/10 bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-brand-dark/80">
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
    <div className={`${scorecardShell} overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-start justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-white/30 ${
          open ? `border-b ${scorecardDivider}` : ""
        }`}
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          {subtitle ? <p className="mt-1 text-xs leading-relaxed text-slate-600">{subtitle}</p> : null}
        </div>
        <span className="mt-0.5 shrink-0 text-sm font-semibold text-brand/50">{open ? "–" : "+"}</span>
      </button>
      {open ? (
        <div className={`border-t ${scorecardDivider} bg-white/35 px-6 py-6`}>{children}</div>
      ) : null}
    </div>
  );
}

const PROGRESS_STEPS: ProgressStep[] = [
  {
    key: "crawl",
    label: "Reading your site",
    detail: "We gather the pages we can see so nothing important is skipped.",
    inference: "Edge crawl only — models stay cold until we have raw pages.",
  },
  {
    key: "structure",
    label: "Making sense of each page",
    detail: "Each URL gets a simple label — what it’s for, and where it sits in the journey.",
    inference: "OpenAI (GPT) emits strict JSON per URL — stage × competency, validated shape.",
  },
  {
    key: "audit",
    label: "Spotting patterns",
    detail: "We look at how the story holds together from first visit to repeat visit.",
    inference:
      "OpenAI + Claude each score the funnel independently; a judge pass merges divergent reads into teasers.",
  },
  {
    key: "map",
    label: "Following the journey",
    detail: "We connect what people see on the site to what usually happens next (email, ads, on-site).",
    inference: "Dual comms drafts (OpenAI ↔ Claude), then synthesis — same cross-check, new surface.",
  },
  {
    key: "rank",
    label: "Picking what to fix first",
    detail: "We sort ideas by what probably helps sales vs. how much work each one is.",
    inference: "Impact × effort gets a second opinion stack before your ranked 1–10 list is sealed.",
  },
  {
    key: "ready",
    label: "Your page is ready",
    detail: "You can read the summary now; the longest write-ups stay in the paid report.",
    inference: "Pipeline closed — artifacts ready to render.",
  },
];

const HUD_TICKERS: Record<ProgressStep["key"], string[]> = {
  crawl: ["edge ▸ sitemap + routes", "fetch ▸ parallel pulls", "normalize ▸ canonicalize"],
  structure: ["openai ▸ classify (json)", "labels ▸ stage × type", "validate ▸ strict shape"],
  audit: ["openai ▸ funnel draft", "claude ▸ 2nd read", "judge ▸ merge + teaser", "cross-check ▸ conflicts"],
  map: ["openai ▸ comms draft", "claude ▸ alt map", "judge ▸ synth flows"],
  rank: ["openai ▸ rank v1", "claude ▸ challenge", "judge ▸ lock top-10"],
  ready: ["persist ▸ saved", "ui ▸ scorecard render"],
};

function aiHudLanes(active: ProgressStep["key"]): { openai: boolean; claude: boolean; judge: boolean } {
  switch (active) {
    case "crawl":
      return { openai: false, claude: false, judge: false };
    case "structure":
      return { openai: true, claude: false, judge: false };
    case "audit":
    case "map":
    case "rank":
      return { openai: true, claude: true, judge: true };
    case "ready":
      return { openai: false, claude: false, judge: false };
    default:
      return { openai: false, claude: false, judge: false };
  }
}

function ScanLoadingAiHud({ activeKey }: { activeKey: ProgressStep["key"] }) {
  const [tick, setTick] = useState(0);
  const lanes = aiHudLanes(activeKey);
  const lines = HUD_TICKERS[activeKey];

  useEffect(() => {
    setTick(0);
  }, [activeKey]);

  useEffect(() => {
    if (lines.length <= 1) return;
    const t = setInterval(() => setTick((i) => (i + 1) % lines.length), 2400);
    return () => clearInterval(t);
  }, [activeKey, lines.length]);

  const line = lines[tick % lines.length] ?? lines[0];

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap gap-2">
        <span
          className={`inline-flex min-w-[5.5rem] flex-col rounded-lg border px-2.5 py-1.5 transition-all duration-300 ${
            lanes.openai
              ? "border-accent/40 bg-gradient-to-br from-slate-950 to-brand text-white shadow-[0_0_16px_rgba(34,211,238,0.18)]"
              : "border-slate-200/80 bg-white/80 text-slate-500"
          }`}
        >
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-accent">OpenAI</span>
          <span className={`text-[10px] font-semibold ${lanes.openai ? "text-white" : ""}`}>GPT stack</span>
        </span>
        <span
          className={`inline-flex min-w-[5.5rem] flex-col rounded-lg border px-2.5 py-1.5 transition-all duration-300 ${
            lanes.claude
              ? "border-violet-400/50 bg-gradient-to-br from-slate-950 via-[#1a1033] to-brand text-white shadow-[0_0_16px_rgba(167,139,250,0.2)]"
              : "border-slate-200/80 bg-white/80 text-slate-500"
          }`}
        >
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-violet-300">Claude</span>
          <span className={`text-[10px] font-semibold ${lanes.claude ? "text-white" : ""}`}>Anthropic</span>
        </span>
        <span
          className={`inline-flex min-w-[5.5rem] flex-col rounded-lg border px-2.5 py-1.5 transition-all duration-300 ${
            lanes.judge
              ? "border-brand-muted/60 bg-gradient-to-br from-brand to-[#051030] text-white shadow-[0_0_14px_rgba(0,4,53,0.35)]"
              : "border-slate-200/80 bg-white/80 text-slate-500"
          }`}
        >
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-brand-muted">Judge</span>
          <span className={`text-[10px] font-semibold ${lanes.judge ? "text-white" : ""}`}>Merge layer</span>
        </span>
      </div>
      <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 shadow-inner">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_40%,rgba(34,211,238,0.04)_50%,transparent_60%)]" />
        <p className="font-mono text-[10px] leading-relaxed text-slate-300">
          <span className="select-none text-accent/80">λ </span>
          <span className="text-slate-500">reasoning_trace</span>
          <span className="text-accent animate-cursor-blink">▍</span>
        </p>
        <p className="mt-1.5 min-h-[1.1rem] font-mono text-[11px] leading-snug tracking-tight text-accent/95">
          <span className="block truncate whitespace-nowrap">{line}</span>
        </p>
      </div>
      <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
        {lanes.openai || lanes.claude
          ? "OpenAI ↔ Claude cross-check · judge synthesizes"
          : "Models idle · edge workers fetching"}
      </p>
    </div>
  );
}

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

function flowStatusPlain(s: string): string {
  switch (s) {
    case "ready":
      return "Looks covered";
    case "partial":
      return "Only partly there";
    case "missing":
      return "Hard to see on the site";
    default:
      return s;
  }
}

function flowPriorityPlain(p: string): string {
  switch (p) {
    case "critical":
      return "Do this first";
    case "high":
      return "High priority";
    case "medium":
      return "Medium priority";
    case "low":
      return "When you have time";
    default:
      return p;
  }
}

function effortPlain(e: string): string {
  switch (e) {
    case "low":
      return "Quick to ship";
    case "medium":
      return "Some work";
    case "high":
      return "Bigger project";
    default:
      return e;
  }
}

function impactPlain(i: string): string {
  switch (i) {
    case "high":
      return "High payoff";
    case "medium":
      return "Medium payoff";
    case "low":
      return "Smaller payoff";
    default:
      return i;
  }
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
        <section className={`relative overflow-hidden ${scorecardShell} p-6 sm:p-8`}>
          <div
            className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-accent/[0.06] blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-52 w-52 rounded-full bg-brand/[0.07] blur-3xl"
            aria-hidden="true"
          />

          <div className="relative">
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-brand/55">Live pipeline</p>
            <p className="mb-4 text-sm font-semibold text-slate-800">{status.phaseLabel}</p>

            <div className="relative mb-2 h-2.5 overflow-hidden rounded-full border border-brand/10 bg-slate-900/[0.05] shadow-inner">
              <div
                className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-brand via-[#0c2870] to-brand transition-[width] duration-500 ease-out"
                style={{ width: `${Math.max(5, status.progress)}%` }}
              >
                <div
                  className="pointer-events-none absolute inset-y-0 w-[42%] bg-gradient-to-r from-transparent via-white/35 to-transparent animate-scan-sheen"
                  aria-hidden="true"
                />
              </div>
            </div>
            <p className="mb-5 font-mono text-[10px] tabular-nums text-slate-500">
              progress_pct={Math.round(status.progress)}
              <span className="mx-1.5 text-slate-300">·</span>
              stage={activeKey}
            </p>

            <ScanLoadingAiHud activeKey={activeKey} />

            <div className="space-y-2.5 border-t border-slate-200/90 pt-5">
              {PROGRESS_STEPS.map((step) => {
                const st = stepState(activeKey, step.key);
                return (
                  <div
                    key={step.key}
                    className={`flex gap-3 rounded-xl py-1.5 pl-1.5 pr-2 transition-colors ${
                      st === "active"
                        ? "bg-gradient-to-r from-brand-soft/80 via-white/90 to-transparent ring-1 ring-accent/25 shadow-sm"
                        : ""
                    }`}
                  >
                    <div className="w-6 shrink-0">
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
                      {st === "active" && step.inference ? (
                        <p className="mt-2 border-l-2 border-accent/40 pl-2 font-mono text-[10px] leading-relaxed text-brand/90">
                          {step.inference}
                        </p>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-5 text-xs leading-relaxed text-slate-500">
              Most sites finish in about a minute or two.
              <span className="mt-1 block font-mono text-[10px] text-slate-400">
                wall_clock_eta ≈ 60–120s · provider round-trips batched
              </span>
            </p>
          </div>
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
              {!paid ? (
                <p className="text-xs leading-relaxed text-slate-600">
                  <span className="font-semibold text-slate-800">CRO & Optimization</span> is fully open;{" "}
                  <span className="font-semibold text-slate-800">CRM, SEO, Content, and Business Management</span>{" "}
                  unlock with the full report.
                </p>
              ) : null}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <SpecialistCard
                  title="CRO & Optimization"
                  score={specialistScores.cro}
                  locked={false}
                  pills={["Friction", "Checkout", "Forms"]}
                  preview={
                    <div className={`${scorecardInset} px-3 py-3`}>
                      <SpecialistBullets items={specialistFocus.cro} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="CRM & Loyalty"
                  score={specialistScores.crm}
                  locked={!paid}
                  pills={["Lifecycle", "Email", "Retention"]}
                  preview={
                    <div className={`${scorecardInset} px-3 py-3`}>
                      <SpecialistBullets items={specialistFocus.crm} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="SEO & Discovery"
                  score={specialistScores.seo}
                  locked={!paid}
                  pills={["Snippets", "Structure", "Indexing"]}
                  preview={
                    <div className={`${scorecardInset} px-3 py-3`}>
                      <SpecialistBullets items={specialistFocus.seo} />
                    </div>
                  }
                />
                <SpecialistCard
                  title="Content & Messaging"
                  score={specialistScores.content}
                  locked={!paid}
                  pills={["Story", "Proof", "Offer"]}
                  preview={
                    <div className={`${scorecardInset} px-3 py-3`}>
                      <SpecialistBullets items={specialistFocus.content} />
                    </div>
                  }
                />
                <div className="sm:col-span-2">
                  <SpecialistCard
                    title="Business Management"
                    score={specialistScores.business}
                    locked={!paid}
                    pills={["Ranks 1–4", "Impact order", "Execution stack"]}
                    preview={
                      <BusinessManagementRanked actions={scan.action_list?.actions ?? []} />
                    }
                  />
                </div>
              </div>
            </section>
          ) : null}

          {!paid && socialLabels(scan.social_links).length ? (
            <section className={`${scorecardShell} p-6 sm:p-8`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Social profiles we spotted</p>
                  <p className="mt-1 text-xs text-slate-600">
                    A short read on tone, buttons, and how traffic moves — included when you buy the full report.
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
            <section className={`${scorecardShell} p-6 sm:p-8`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">More in the full report</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Pill tone="money">Big levers</Pill>
                  <Pill tone="warn">Quick wins</Pill>
                  <Pill>Walkthrough notes</Pill>
                </div>
              </div>
            </section>
          ) : null}

          {scan.funnel_analysis ? (
            <section className="space-y-4">
              <Accordion
                title="Findings in more detail"
                subtitle="Everything open here you can read in full. Blurred blocks are only in the paid report."
              >
              <div className="space-y-4 sm:space-y-5">
              <div>
                <p className="text-sm font-semibold text-slate-900">Awareness</p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  First impression — what’s already clear and what to tighten while people discover you.
                </p>

                <ul className="mt-4 space-y-3">
                  {(scan.funnel_analysis.awareness.findings ?? []).slice(0, 8).map((f, idx) => (
                    <li key={idx} className={detailListItemClass}>
                      <p className="text-sm text-slate-800">{f.text}</p>
                      {f.url ? (
                        <p className="mt-2 truncate font-mono text-xs text-slate-500">{f.url}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>

                {(scan.funnel_analysis.awareness.recommendations ?? []).length ? (
                  <div className="mt-5">
                    <p className="text-sm font-semibold text-slate-900">What we’d try first</p>
                    <ul className="mt-3 space-y-3">
                      {scan.funnel_analysis.awareness.recommendations.slice(0, 3).map((r, idx) => (
                        <li key={idx} className={detailListItemClass}>
                          <p className="text-sm leading-relaxed text-slate-700">{r}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Consideration</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">More revenue</Pill>
                          <Pill>Trust</Pill>
                          <Pill>Hard choices</Pill>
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
                  <ul className="mt-5 space-y-3">
                    {(scan.funnel_analysis.consideration.findings ?? []).slice(0, 8).map((f, idx) => (
                      <li key={idx} className={detailListItemClass}>
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-xs text-slate-500">{f.url}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Conversion</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Checkout drops</Pill>
                          <Pill>Extra steps</Pill>
                          <Pill>Clear offer</Pill>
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
                  <ul className="mt-5 space-y-3">
                    {(scan.funnel_analysis.conversion.findings ?? []).slice(0, 8).map((f, idx) => (
                      <li key={idx} className={detailListItemClass}>
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-xs text-slate-500">{f.url}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Retention</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Repeat sales</Pill>
                          <Pill>Email list</Pill>
                          <Pill>Come back</Pill>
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
                  <ul className="mt-5 space-y-3">
                    {(scan.funnel_analysis.retention.findings ?? []).slice(0, 8).map((f, idx) => (
                      <li key={idx} className={detailListItemClass}>
                        <p className="text-sm text-slate-800">{f.text}</p>
                        {f.url ? (
                          <p className="mt-2 truncate font-mono text-xs text-slate-500">{f.url}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Site and follow-ups</p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        {blurWrap(
                          false,
                          <div className="flex flex-wrap gap-2">
                            <Pill>Welcome email</Pill>
                            <Pill>Left cart</Pill>
                            <Pill>After purchase</Pill>
                            <Pill>Ads that follow</Pill>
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
                  <ul className="mt-5 space-y-3">
                    {(scan.communication_map?.flows ?? []).slice(0, 6).map((f, idx) => (
                      <li key={idx} className={detailListItemClass}>
                        <p className="text-sm font-semibold text-slate-900">{f.name}</p>
                        <p className="mt-1 text-sm text-slate-700">
                          Where it stands: <span className="font-medium">{flowStatusPlain(f.status)}</span> · Order:{" "}
                          <span className="font-medium">{flowPriorityPlain(f.priority)}</span>
                        </p>
                        {f.recommendation ? (
                          <p className="mt-2 text-sm text-slate-600">{f.recommendation}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">What to do first</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Ten tasks ranked 1–10 by impact (then speed to ship).
                    </p>
                    {!paid ? (
                      <div className="mt-2 space-y-3">
                        <div className="flex flex-wrap gap-2">
                          <Pill tone="money">Big payoff</Pill>
                          <Pill tone="warn">Fast to ship</Pill>
                          <Pill>Already ordered</Pill>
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
                  <ul className="mt-5 space-y-3">
                    {ensureTenActionsByImpact(scan.action_list?.actions ?? []).map((a) => (
                      <li key={a.rank} className={detailListItemClass}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <p className="text-sm font-semibold text-slate-900">
                            #{a.rank} {a.action}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <Pill tone={impactTone(a.impact)}>{impactPlain(a.impact)}</Pill>
                            <Pill>{effortPlain(a.effort)}</Pill>
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-slate-700">{a.details}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {!paid ? (
                <section className={`${detailListItemClass} text-center`}>
                  <p className="text-base font-semibold text-slate-900">
                    Get the full write-up
                  </p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    Longer notes on each funnel step, the follow-up map, and the ordered task list — same scan, more depth.
                  </p>
                  <div className="mt-5">
                    <Link
                      href="/"
                      className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
                    >
                      Request full report
                    </Link>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">
                    Card payment and PDF export are on the roadmap next.
                  </p>
                </section>
              ) : null}
              </div>
              </Accordion>
            </section>
          ) : null}

          <Accordion
            title="Every page we looked at"
            subtitle="What we tagged each URL as — stage in the journey and page type."
            defaultOpen={false}
          >
            <ul className="space-y-3">
              {(scan.classifications ?? []).map((row) => (
                <li
                  key={row.url}
                  className={detailListItemClass}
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
                No pages were labeled — often that means we only hit sitemaps, XML, or robots files.
              </p>
            ) : null}
          </Accordion>
        </>
      ) : null}

      <footer className="border-t border-slate-200 pt-8 text-center" />
    </div>
  );
}
