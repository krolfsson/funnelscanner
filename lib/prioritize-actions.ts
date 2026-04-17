import OpenAI from "openai";
import { ensureTenActionsByImpact } from "@/lib/action-list-top10";
import type { ActionList, CommunicationMap, FunnelAnalysis } from "@/lib/scan-types";
import { openaiAnthropicThenOpenaiJudge } from "@/lib/cross-provider-judge";

function validateActionList(raw: unknown): ActionList {
  if (typeof raw !== "object" || raw === null) throw new Error("Action list: invalid JSON root");
  const obj = raw as Record<string, unknown>;
  const actions = Array.isArray(obj.actions) ? obj.actions : [];
  const teaser = typeof obj.teaser === "string" ? obj.teaser : "";

  const normalized = actions
    .filter((a) => typeof a === "object" && a !== null)
    .map((a) => a as Record<string, unknown>)
    .map((a, idx) => ({
      rank: Number(a.rank) || idx + 1,
      action: typeof a.action === "string" ? a.action : "",
      impact:
        a.impact === "high" || a.impact === "medium" || a.impact === "low"
          ? (a.impact as "high" | "medium" | "low")
          : ("medium" as const),
      effort:
        a.effort === "high" || a.effort === "medium" || a.effort === "low"
          ? (a.effort as "high" | "medium" | "low")
          : ("medium" as const),
      details: typeof a.details === "string" ? a.details : "",
      related_flow: typeof a.related_flow === "string" ? a.related_flow : undefined,
      pages_involved: Array.isArray(a.pages_involved)
        ? a.pages_involved.filter((p): p is string => typeof p === "string").slice(0, 20)
        : undefined,
    }))
    .filter((a) => a.action.length > 0 && a.details.length > 0)
    .slice(0, 30);

  return { actions: normalized, teaser };
}

const SYSTEM = `You turn analysis into a short to-do list for a marketing or e-commerce lead. Tone: direct, friendly, no jargon.

Return ONLY valid JSON (no markdown).

Writing constraints:
- Return **exactly 10** actions in the "actions" array, ranked 1–10 with "rank" set accordingly. Sort by impact first (high before medium before low), then prefer lower effort within the same impact.
- Each "action" title should sound like a task in a stand-up (specific verb + object), not a strategy deck headline.
- "details": max 2 sentences, say what to change and where; avoid buzzwords ("leverage", "optimize", "unlock", "north star").
- Keep the top-level "teaser" to max 2 sentences (editor pass may refine it).`;

export async function prioritizeActions(params: {
  funnelAnalysis: FunnelAnalysis;
  communicationMap: CommunicationMap;
  focusNotes?: string;
}): Promise<ActionList> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY in environment");

  const openai = new OpenAI({ apiKey });
  const funnelAnalysis = JSON.stringify(params.funnelAnalysis);
  const communicationMap = JSON.stringify(params.communicationMap);
  const focus =
    params.focusNotes && params.focusNotes.trim().length > 0
      ? `\n\nClient focus notes (bias ranking toward these):\n${params.focusNotes.trim()}`
      : "";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o",
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM },
      {
        role: "user",
        content: `Based on this funnel analysis and communication map, create a prioritized action list.

Funnel analysis:
${funnelAnalysis}

Communication map:
${communicationMap}
${focus}

Return **exactly 10** actions. Rank 1 = highest impact (break ties with lower effort first).

Return JSON:
{
  "actions": [
    {
      "rank": 1,
      "action": "...",
      "impact": "high|medium|low",
      "effort": "high|medium|low",
      "details": "...",
      "related_flow": "optional string",
      "pages_involved": ["optional", "paths"]
    }
  ],
  "teaser": "One or two plain sentences that sum up the list without naming every URL"
}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("OpenAI returned empty action list");
  const list = validateActionList(JSON.parse(raw));
  list.actions = ensureTenActionsByImpact(list.actions);

  // Multi-provider: OpenAI analyst + Anthropic analyst → OpenAI judge (3 sentences).
  list.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: "Prioritized actions teaser",
    input: JSON.stringify(list.actions),
  });

  return list;
}

