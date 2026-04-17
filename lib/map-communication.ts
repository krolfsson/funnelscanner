import OpenAI from "openai";
import type {
  CommunicationMap,
  FunnelAnalysis,
  PageClassificationRow,
} from "@/lib/scan-types";
import { openaiAnthropicThenOpenaiJudge } from "@/lib/cross-provider-judge";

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

function validateCommunicationMap(raw: unknown): CommunicationMap {
  if (typeof raw !== "object" || raw === null) throw new Error("Comms map: invalid JSON root");
  const obj = raw as Record<string, unknown>;
  const flows = Array.isArray(obj.flows) ? obj.flows : [];
  const teaser = typeof obj.teaser === "string" ? obj.teaser : "";

  const normalizedFlows = flows
    .filter((f) => typeof f === "object" && f !== null)
    .map((f) => f as Record<string, unknown>)
    .map((f) => ({
      channel: typeof f.channel === "string" ? f.channel : "email",
      name: typeof f.name === "string" ? f.name : "Flow",
      evidence:
        f.evidence === "observed" || f.evidence === "inferred"
          ? (f.evidence as "observed" | "inferred")
          : "inferred",
      status:
        f.status === "ready" || f.status === "partial" || f.status === "missing"
          ? (f.status as "ready" | "partial" | "missing")
          : "partial",
      priority:
        f.priority === "critical" ||
        f.priority === "high" ||
        f.priority === "medium" ||
        f.priority === "low"
          ? (f.priority as "critical" | "high" | "medium" | "low")
          : "medium",
      steps: Array.isArray(f.steps)
        ? f.steps
            .filter((s) => typeof s === "object" && s !== null)
            .map((s) => s as Record<string, unknown>)
            .map((s) => ({
              step: Number(s.step) || 0,
              description: typeof s.description === "string" ? s.description : "",
              link_to: typeof s.link_to === "string" ? s.link_to : null,
              drive_traffic_to: typeof s.drive_traffic_to === "string" ? s.drive_traffic_to : null,
              trigger: typeof s.trigger === "string" ? s.trigger : "",
              existing_page: typeof s.existing_page === "string" ? s.existing_page : null,
              action:
                s.action === "use_existing" || s.action === "create_new"
                  ? (s.action as "use_existing" | "create_new")
                  : ("use_existing" as const),
              note: typeof s.note === "string" ? s.note : "",
            }))
            .filter((s) => s.step > 0 && s.description.length > 0)
            .slice(0, 15)
        : [],
      recommendation: typeof f.recommendation === "string" ? f.recommendation : "",
    }))
    .slice(0, 20);

  return { flows: normalizedFlows, teaser };
}

const SYSTEM = `You map what happens on the website to follow-ups (email, ads, on-site). Write for someone who runs the shop day to day — clear and concrete, not slide-deck language.

Return ONLY valid JSON (no markdown).

Writing constraints:
- Flow names, step descriptions, and notes: plain English. Say who does what and on which page when possible.
- Avoid buzzwords ("orchestrate", "lifecycle", "omnichannel", "synergy", "touchpoint"); use normal words instead.
- Keep each flow "recommendation" to max 2 sentences. Keep the top-level "teaser" to max 2 sentences (editor pass may refine it).`;

export async function mapCommunication(params: {
  siteUrl: string;
  classifiedPages: PageClassificationRow[];
  funnelAnalysis: FunnelAnalysis;
  focusNotes?: string;
}): Promise<CommunicationMap> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("Missing OPENAI_API_KEY in environment");

  const openai = new OpenAI({ apiKey });
  const domain = safeDomain(params.siteUrl);
  const classifiedPages = JSON.stringify(compactClassifications(params.classifiedPages.slice(0, 50)));
  const funnelAnalysis = JSON.stringify(params.funnelAnalysis);
  const focus =
    params.focusNotes && params.focusNotes.trim().length > 0
      ? `\n\nClient focus notes (prioritize in flows/steps):\n${params.focusNotes.trim()}`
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

Classified pages:
${classifiedPages}

Funnel analysis:
${funnelAnalysis}
${focus}

Important: a crawl cannot reliably tell you what emails/ads already exist in their tools. So treat this as a MUST-HAVE blueprint:
- Define which conversations/flows must exist.
- For each step, specify exactly what page the click should go to (link_to) and which page should receive traffic (drive_traffic_to) when relevant.
- Decide "ready/partial/missing" based on whether the required destination pages and on-site capture surfaces exist in the pages list. Do NOT mark "ready" just because the business *should* have it.
- Set flow.evidence = "inferred" unless there is strong on-site evidence (e.g. an on-site signup capture page/component) that suggests the flow is live.

Map existing pages to these flows, and identify missing pages that must be created.

Flows to map:
- EMAIL: Welcome, Browse Abandonment, Abandoned Cart, Post Purchase, Review Request, Win-back, VIP/Loyalty
- PAID ADS: Top/Middle/Bottom retargeting, Google Shopping, Google Search
- ON-SITE: Pop-ups/email capture, Exit intent, Cross-sell/upsell

Return JSON:
{
  "flows": [
    {
      "channel": "email|paid_ads|on_site",
      "name": "Welcome Flow",
      "status": "ready|partial|missing",
      "priority": "critical|high|medium|low",
      "evidence": "observed|inferred",
      "steps": [
        {
          "step": 1,
          "description": "...",
          "trigger": "what starts this step",
          "existing_page": "/path-or-full-url-or-null",
          "link_to": "/path-or-full-url-or-null",
          "drive_traffic_to": "/path-or-full-url-or-null",
          "action": "use_existing|create_new",
          "note": "..."
        }
      ],
      "recommendation": "..."
    }
  ],
  "teaser": "..."
}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) throw new Error("OpenAI returned empty communication map");
  const comms = validateCommunicationMap(JSON.parse(raw));

  // Multi-provider: OpenAI analyst + Anthropic analyst → OpenAI judge (3 sentences).
  comms.teaser = await openaiAnthropicThenOpenaiJudge({
    openai,
    topic: `${domain} — Communication map teaser`,
    input: JSON.stringify(comms),
  });

  return comms;
}

