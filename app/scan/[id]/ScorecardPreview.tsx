"use client";

import type { HeuristicFunnelScores } from "@/lib/scorecard-heuristic";

function ringStroke(score: number): string {
  if (score >= 65) return "#059669";
  if (score >= 40) return "#0ea5e9";
  return "#f97316";
}

function ScoreRing({ score }: { score: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const dash = (score / 100) * c;
  const stroke = ringStroke(score);

  return (
    <div className="relative mx-auto h-36 w-36 shrink-0">
      <svg className="-rotate-90" viewBox="0 0 120 120" aria-hidden>
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="10"
        />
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
        <span className="text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
          {score}
        </span>
        <span className="text-xs font-medium text-slate-500">/ 100</span>
      </div>
    </div>
  );
}

function PhaseBar({
  emoji,
  label,
  score,
}: {
  emoji: string;
  label: string;
  score: number;
}) {
  const pct = (score / 10) * 100;
  const barColor =
    score >= 7
      ? "bg-emerald-600"
      : score >= 4
        ? "bg-sky-500"
        : "bg-orange-400";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-[14px]">
        <span className="font-medium text-slate-800">
          {emoji} {label}
        </span>
        <span className="tabular-nums text-slate-500">{score}/10</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-700 ease-out ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ScorecardPreview({ scores }: { scores: HeuristicFunnelScores }) {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-card sm:p-8">
      <p className="mb-1 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
        Funnel score
      </p>
      <p className="mb-6 text-center text-xs leading-relaxed text-slate-500">
        Quick heuristic from page tags — full multi-step GPT scoring ships next.
      </p>

      <div className="flex flex-col items-center gap-8 sm:flex-row sm:items-start sm:justify-center sm:gap-12">
        <ScoreRing score={scores.overall} />
        <div className="w-full max-w-sm flex-1 space-y-5">
          <PhaseBar emoji="📢" label="Awareness" score={scores.awareness} />
          <PhaseBar emoji="🎯" label="Consideration" score={scores.consideration} />
          <PhaseBar emoji="💰" label="Conversion" score={scores.conversion} />
          <PhaseBar emoji="❤️" label="Retention" score={scores.retention} />
        </div>
      </div>
    </section>
  );
}
