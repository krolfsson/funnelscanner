"use client";

import type { HeuristicFunnelScores } from "@/lib/scorecard-heuristic";
import { useEffect, useState } from "react";
import {
  scorecardDivider,
  scorecardEyebrow,
  scorecardInset,
  scorecardShell,
} from "./scorecard-shell";

export function buildFunnelScorecardSummary(scores: HeuristicFunnelScores): string {
  const pairs: [string, number][] = [
    ["Awareness", scores.awareness],
    ["Consideration", scores.consideration],
    ["Conversion", scores.conversion],
    ["Retention", scores.retention],
  ];
  const by = [...pairs].sort((a, b) => b[1] - a[1]);
  const [strongName, strongV] = by[0];
  const [weakName, weakV] = by[3];
  return `Blended funnel strength sits at ${scores.overall}/100 — ${strongName} is your strongest phase (${strongV}/10) and ${weakName} needs the most work (${weakV}/10); the five specialist cards below map that into CRO, CRM, SEO, content, and business priorities.`;
}

function ringStroke(score: number): string {
  if (score >= 65) return "#000435";
  if (score >= 40) return "#1e3a5f";
  return "#94a3b8";
}

function ScoreRing({ score, reveal }: { score: number; reveal: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const dash = reveal ? (score / 100) * c : 0;
  const stroke = ringStroke(score);

  return (
    <div className="relative mx-auto h-36 w-36 shrink-0">
      <svg className="-rotate-90" viewBox="0 0 120 120" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgb(0 4 53 / 0.08)" strokeWidth="10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke={stroke}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className="transition-[stroke-dasharray] duration-1000 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`text-3xl font-semibold tabular-nums tracking-tight text-brand transition-all duration-700 ${
            reveal ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
          }`}
        >
          {score}
        </span>
        <span className="text-xs font-medium text-slate-500">of 100</span>
      </div>
    </div>
  );
}

const PHASES = [
  { key: "awareness" as const, label: "Awareness" },
  { key: "consideration" as const, label: "Consideration" },
  { key: "conversion" as const, label: "Conversion" },
  { key: "retention" as const, label: "Retention" },
];

function PhaseBar({
  label,
  score,
  index,
  reveal,
}: {
  label: string;
  score: number;
  index: number;
  reveal: boolean;
}) {
  const pct = (score / 10) * 100;
  const fill = score >= 7 ? "bg-brand" : score >= 4 ? "bg-brand/55" : "bg-brand/25";

  return (
    <div className="grid grid-cols-[2.25rem_1fr] items-start gap-3 border-b border-brand/[0.06] pb-4 last:border-0 last:pb-0">
      <span className="pt-0.5 font-mono text-[11px] font-semibold tabular-nums leading-none text-brand/60">
        {String(index).padStart(2, "0")}
      </span>
      <div
        className={`min-w-0 space-y-2 transition-all duration-700 ${
          reveal ? "opacity-100 translate-x-0" : "opacity-0 translate-x-1"
        }`}
        style={{ transitionDelay: `${110 + index * 90}ms` }}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm font-medium text-slate-900">{label}</span>
          <span className="shrink-0 text-sm tabular-nums text-slate-600">
            {score}
            <span className="text-slate-400">/10</span>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-brand/[0.1]">
          <div
            className={`h-full rounded-full transition-[width] duration-900 ease-out ${fill}`}
            style={{ width: `${reveal ? pct : 0}%`, transitionDelay: `${140 + index * 120}ms` }}
          />
        </div>
      </div>
    </div>
  );
}

export function ScorecardPreview({ scores }: { scores: HeuristicFunnelScores }) {
  const summary = buildFunnelScorecardSummary(scores);
  const [reveal, setReveal] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setReveal(true), 80);
    return () => clearTimeout(t);
  }, []);

  return (
    <section className={`${scorecardShell} px-5 py-6 sm:px-8 sm:py-7`}>
      <header className={`border-b ${scorecardDivider} pb-5`}>
        <p className={scorecardEyebrow}>Funnel score</p>
        <p
          className={`mt-3 max-w-2xl text-sm font-medium leading-relaxed text-slate-800 transition-all duration-700 ${
            reveal ? "opacity-100 translate-y-0" : "opacity-0 translate-y-1"
          }`}
        >
          {summary}
        </p>
        <p className="mt-2 max-w-xl text-xs leading-relaxed text-slate-500">
          Ring = blended 0–100; rows = same journey in four stages (each 0–10).
        </p>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)] lg:items-stretch lg:gap-8">
        <div
          className={`${scorecardInset} flex flex-col items-center justify-center px-6 py-8 lg:min-h-[280px]`}
        >
          <ScoreRing score={scores.overall} reveal={reveal} />
          <p className="mt-4 max-w-[12rem] text-center text-xs leading-relaxed text-slate-500">
            Weighted blend of the four stages — not a school grade, a snapshot.
          </p>
        </div>

        <div className={`${scorecardInset} flex flex-col justify-center px-5 py-6 sm:px-6`}>
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Stage breakdown</p>
          <div className="space-y-0">
            {PHASES.map((row, i) => (
              <PhaseBar
                key={row.key}
                label={row.label}
                score={scores[row.key] as number}
                index={i + 1}
                reveal={reveal}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
