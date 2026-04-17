import type { ActionItem } from "@/lib/scan-types";

function impactVal(i: ActionItem["impact"]): number {
  return i === "high" ? 3 : i === "medium" ? 2 : 1;
}

function effortVal(e: ActionItem["effort"]): number {
  return e === "low" ? 3 : e === "medium" ? 2 : 1;
}

const PAD_TEMPLATES: Omit<ActionItem, "rank">[] = [
  {
    action: "Re-check analytics on the pages you changed",
    impact: "medium",
    effort: "low",
    details:
      "After shipping bigger fixes, confirm bounce and conversion on the same URLs so you know what actually moved.",
  },
  {
    action: "Document one “source of truth” for pricing and offers",
    impact: "medium",
    effort: "low",
    details:
      "Keep copy consistent across site, checkout, and email so customers never see conflicting numbers or terms.",
  },
  {
    action: "Add a simple post-purchase thank-you with one clear next step",
    impact: "medium",
    effort: "medium",
    details:
      "Right after buy, tell them what happens next (shipping email, login, support) in one short screen or email.",
  },
  {
    action: "Tighten internal links between top entry pages and money pages",
    impact: "low",
    effort: "low",
    details:
      "From your main blog or landing pages, add obvious links to pricing or bestsellers so curious visitors can move on.",
  },
  {
    action: "Schedule a quarterly pass on outdated promos and banners",
    impact: "low",
    effort: "low",
    details:
      "Remove expired campaigns sitewide so nobody hits a dead code or an old promise.",
  },
  {
    action: "Align paid landing pages with the headline on the ad",
    impact: "medium",
    effort: "medium",
    details:
      "Match the first visible line on the page to the ad text people clicked — it usually lifts quality score and trust.",
  },
  {
    action: "Capture one “why they didn’t buy” note from support each week",
    impact: "low",
    effort: "low",
    details:
      "A lightweight habit: log objections from chat or email and feed the best ones back into FAQ and checkout copy.",
  },
];

/**
 * Always returns exactly 10 actions, sorted by impact (then lower effort first), ranks 1–10.
 * Pads with sensible follow-ups if the model returned fewer than 10.
 */
export function ensureTenActionsByImpact(actions: ActionItem[]): ActionItem[] {
  const sorted = [...actions].sort((a, b) => {
    const di = impactVal(b.impact) - impactVal(a.impact);
    if (di !== 0) return di;
    const de = effortVal(b.effort) - effortVal(a.effort);
    if (de !== 0) return de;
    return a.rank - b.rank;
  });

  const taken = sorted.slice(0, 10).map((a, idx) => ({ ...a, rank: idx + 1 }));
  let padIdx = 0;
  while (taken.length < 10) {
    const t = PAD_TEMPLATES[padIdx % PAD_TEMPLATES.length];
    padIdx++;
    taken.push({
      rank: taken.length + 1,
      action: t.action,
      impact: t.impact,
      effort: t.effort,
      details: t.details,
    });
  }
  return taken.map((a, idx) => ({ ...a, rank: idx + 1 }));
}
