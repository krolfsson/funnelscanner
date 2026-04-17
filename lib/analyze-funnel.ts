import OpenAI from "openai";
import type { FunnelAnalysis, PageClassificationRow } from "@/lib/scan-types";
import { openaiAnthropicThenOpenaiJudge } from "@/lib/cross-provider-judge";

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function safeDomain(inputUrl: string): string {
  try {
    const u = new URL(/^https?:\/\//i.test(inputUrl) ? inputUrl : `https://${inputUrl}`);
    return u.hostname;
  } catch {
    return inputUrl;
  }
}

function compactClassifications(rows: PageClassificationRow[]) {
  return rows.map((r) => ({
    url: r.url,
    title: r.title,
    page_type: r.data.page_type,
    funnel_stage: r.data.funnel_stage,
    has_cta: r.data.has_cta,
    cta_type: r.data.cta_type,
    has_social_proof: r.data.has_social_proof,
    has_email_signup: r.data.has_email_signup,
    has_reviews: r.data.has_reviews,
    seo_basics: r.data.seo_basics,
    quality_notes: r.data.quality_notes,
  }));
}

function validateFunnelAnalysis(raw: unknown): FunnelAnalysis {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Funnel analysis: invalid JSON root");
  }
  const obj = raw as Record<string, unknown>;
  const overall_score = clamp(Number(obj.overall_score), 0, 100);

  const readPhase = (k: string) => {
    const p = obj[k];
    if (typeof p !== "object" || p === null) {
      throw new Error(`Funnel analysis: missing phase ${k}`);
    }
    const phase = p as Record<string, unknown>;
    const score = clamp(Number(phase.score), 0, 10);
    const teaser = typeof phase.teaser === "string" ? phase.teaser : "";
    const recommendations = Array.isArray(phase.recommendations)
      ? phase.recommendations.filter((x): x is string => typeof x === "string").slice(0, 10)
      : [];
    const findings = Array.isArray(phase.findings)
      ? phase.findings
          .filter((x) => typeof x === "object" && x !== null)
          .map((x) => x as Record<string, unknown>)
          .map((x) => ({
            type:
              x.type === "positive" || x.type === "warning" || x.type === "negative"
                ? (x.type as "positive" | "warning" | "negative")
                : "warning",
            text: typeof x.text === "string" ? x.text : "",
            url: typeof x.url === "string" ? x.url : undefined,
          }))
          .filter((f) => f.text.length > 0)
          .slice(0, 30)
      : [];

    return { score, findings, recommendations, teaser };
  };

  return {
    overall_score,
    awareness: readPhase("awareness"),
    consideration: readPhase("consideration"),
    conversion: readPhase("conversion"),
    retention: readPhase("retention"),
  };
}

const SYSTEM = `You help e-commerce and marketing teams understand their site. You are practical and direct, like a colleague who has run growth for a few years — not a keynote speaker.

Return ONLY valid JSON (no markdown).

Writing constraints:
- Findings and recommendations: plain English, short sentences. Say what to change on the page or in the journey, with a URL when you have one.
- Avoid buzzwords and consultant filler (e.g. "leverage", "synergy", "unlock", "north star", "double down", "ecosystem", "touchpoint").
- Keep teasers to max 2 sentences (filled in later by an editor pass).`;

export async function analyzeFunnel(params: {
  siteUrl: string;
  classifiedPages: PageClassificationRow[];
  focusNotes?: string;
}): Promise<FunnelAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY in environment");
  }

  const openai = new OpenAI({ apiKey });
  const domain = safeDomain(params.siteUrl);

  // Token guard: keep only first N rows (classification is already capped, but be safe).
  const capped = params.classifiedPages.slice(0, 50);
  const payload = JSON.stringify(compactClassifications(capped));
  const focus =
    params.focusNotes && params.focusNotes.trim().length > 0
      ? `\n\nClient focus notes (treat as high priority):\n${params.focusNotes.trim()}`
      : "";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o",
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Site: ${domain}

Here are all pages, already classified:
${payload}
${focus}

Analyze the site across four funnel phases. For each phase:
1) What exists (with specific URLs)
2) What is missing vs best practice for e-commerce
3) Score 0-10
4) Top 3 recommendations

Return JSON with this exact shape:
{
  "overall_score": 0-100,
  "awareness": {
    "score": 0-10,
    "findings": [
      { "type": "positive|warning|negative", "text": "...", "url": "..." }
    ],
    "recommendations": ["...", "...", "..."],
    "teaser": "Max 2 short sentences in plain English (a human editor may tighten this later)"
  },
  "consideration": { ...same keys... },
  "conversion": { ...same keys... },
  "retention": { ...same keys... }
}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("OpenAI returned empty funnel analysis");

  const analysis = validateFunnelAnalysis(JSON.parse(raw));

  // Multi-provider: OpenAI analyst + Anthropic analyst → OpenAI judge (3 sentences).
  analysis.awareness.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: `${domain} — Awareness teaser`,
    input: JSON.stringify(analysis.awareness),
  });
  analysis.consideration.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: `${domain} — Consideration teaser`,
    input: JSON.stringify(analysis.consideration),
  });
  analysis.conversion.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: `${domain} — Conversion teaser`,
    input: JSON.stringify(analysis.conversion),
  });
  analysis.retention.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: `${domain} — Retention teaser`,
    input: JSON.stringify(analysis.retention),
  });

  return analysis;
}

