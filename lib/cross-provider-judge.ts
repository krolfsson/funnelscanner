import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";

function pickOpenAIModel(): string {
  return process.env.OPENAI_SUMMARY_MODEL ?? process.env.OPENAI_MODEL ?? "gpt-4o";
}

function pickAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL ?? "claude-3-7-sonnet-latest";
}

export function clampTwoSentences(input: string): string {
  const s = (input ?? "").trim().replace(/\s+/g, " ");
  if (!s) return "";
  const parts = s.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].trim();
  return `${parts[0]} ${parts[1]}`.trim();
}


async function openaiAnalyst(params: {
  openai: OpenAI;
  topic: string;
  input: string;
}): Promise<string> {
  const system = `You write very short summaries for busy site owners.
Use plain English, two sentences max, no jargon. Do NOT mention AI, models, or providers.`;

  const completion = await params.openai.chat.completions.create({
    model: pickOpenAIModel(),
    temperature: 0.6,
    messages: [
      { role: "system", content: system },
      { role: "user", content: `Topic: ${params.topic}\n\nInput:\n${params.input}` },
    ],
  });
  return (completion.choices[0]?.message?.content ?? "").trim();
}

async function anthropicAnalyst(params: {
  topic: string;
  input: string;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("Missing ANTHROPIC_API_KEY in environment");

  const client = new Anthropic({ apiKey });
  const system = `You write very short summaries for busy site owners.
Use plain English, two sentences max, no jargon. Do NOT mention AI, models, or providers.`;

  const msg = await client.messages.create({
    model: pickAnthropicModel(),
    max_tokens: 300,
    temperature: 0.6,
    system,
    messages: [
      {
        role: "user",
        content: `Topic: ${params.topic}\n\nInput:\n${params.input}`,
      },
    ],
  });

  const text = msg.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("\n")
    .trim();

  return text;
}

export async function judgeTwoSentenceSummary(params: {
  openai: OpenAI;
  topic: string;
  context: string;
}): Promise<string> {
  const system = `You are an editor tightening copy for a busy site owner (a few years in e-commerce, not a consultant).
Return ONLY JSON (no markdown).

Rules:
- Output MUST be exactly 2 sentences (no more, no less).
- Tone: clear, specific, human — like a good Slack summary after a review.
- No fluff, no mentions of AI/models/providers.
- Avoid buzzwords ("leverage", "unlock", "north star", "synergy", "ecosystem").
- Do not paste exact URLs or long lists of issues; you can hint at the theme (e.g. checkout worry, weak proof on pricing).`;

  const completion = await params.openai.chat.completions.create({
    model: pickOpenAIModel(),
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: system },
      {
        role: "user",
        content: `Topic: ${params.topic}

Context:
${params.context}

Return JSON:
{ "summary": "..." }`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) return "";
  const parsed = JSON.parse(raw) as { summary?: unknown };
  const summary = typeof parsed.summary === "string" ? parsed.summary : "";
  return clampTwoSentences(summary);
}

export async function openaiAnthropicThenOpenaiJudge(params: {
  openai: OpenAI;
  topic: string;
  input: string;
}): Promise<string> {
  const a = await openaiAnalyst({
    openai: params.openai,
    topic: params.topic,
    input: params.input,
  });

  // Claude is optional at runtime (credits/billing can block). If it fails, fall back to a second OpenAI draft.
  let b: string;
  try {
    b = await anthropicAnalyst({ topic: params.topic, input: params.input });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const second = await openaiAnalyst({
      openai: params.openai,
      topic: `${params.topic} (second pass)`,
      input: params.input,
    });
    b = `Claude unavailable (${msg}).\n\nOpenAI second pass:\n${second}`;
  }

  return judgeTwoSentenceSummary({
    openai: params.openai,
    topic: params.topic,
    context: `OpenAI analyst:\n${a}\n\nAnthropic analyst:\n${b}`,
  });
}

