import type { PageClassificationRow } from "@/lib/scan-types";

export type HeuristicFunnelScores = {
  overall: number;
  awareness: number;
  consideration: number;
  conversion: number;
  retention: number;
};

type FunnelStage = "awareness" | "consideration" | "conversion" | "retention";

/**
 * Förenklad poäng tills ni har full funnel-analys (GPT över hela sajten).
 * Räknar hur många klassificerade sidor som hamnat i respektive fas.
 */
export function heuristicFunnelScores(
  rows: PageClassificationRow[]
): HeuristicFunnelScores {
  const counts: Record<FunnelStage, number> = {
    awareness: 0,
    consideration: 0,
    conversion: 0,
    retention: 0,
  };

  for (const row of rows) {
    const s = row.data.funnel_stage;
    if (s in counts) {
      counts[s as keyof typeof counts] += 1;
    }
  }

  const stageScore = (n: number) => {
    if (n === 0) return 2;
    return Math.min(10, 2 + n * 2);
  };

  const awareness = stageScore(counts.awareness);
  const consideration = stageScore(counts.consideration);
  const conversion = stageScore(counts.conversion);
  const retention = stageScore(counts.retention);

  const overall = Math.round(
    ((awareness + consideration + conversion + retention) / 40) * 100
  );

  return { overall, awareness, consideration, conversion, retention };
}
