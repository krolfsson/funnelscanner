import OpenAI from "openai";

export type PageClassification = {
  page_type: string;
  funnel_stage: string;
  has_cta: boolean;
  cta_type: string;
  has_social_proof: boolean;
  has_email_signup: boolean;
  has_reviews: boolean;
  seo_basics: {
    has_meta_description: boolean;
    has_og_tags: boolean;
    has_h1: boolean;
  };
  quality_notes: string;
};

const CLASSIFICATION_JSON_INSTRUCTION = `You must respond with a single JSON object only (no markdown), with exactly these keys and value types:
{
  "page_type": "blog_post | product_page | category_page | landing_page | about_page | contact_page | faq_page | checkout_page | account_page | policy_page | guide | comparison | review_page | loyalty_page | other",
  "funnel_stage": "awareness | consideration | conversion | retention | none",
  "has_cta": boolean,
  "cta_type": "buy | signup | read_more | contact | none",
  "has_social_proof": boolean,
  "has_email_signup": boolean,
  "has_reviews": boolean,
  "seo_basics": {
    "has_meta_description": boolean,
    "has_og_tags": boolean,
    "has_h1": boolean
  },
  "quality_notes": "short English assessment of page purpose and quality"
}`;

function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n\n[...truncated for token limit...]`;
}

export async function classifyPage(
  page: { url: string; title: string; markdown: string },
  opts?: { focusNotes?: string }
): Promise<PageClassification> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("Missing OPENAI_API_KEY in environment");
  }

  const openai = new OpenAI({ apiKey });
  const content = truncate(page.markdown || "(no body text)", 14_000);
  const focus =
    opts?.focusNotes && opts.focusNotes.trim().length > 0
      ? `\n\nClient focus (prioritize when relevant):\n${opts.focusNotes.trim()}`
      : "";

  const completion = await openai.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4o",
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are an expert on e-commerce and marketing funnels. ${CLASSIFICATION_JSON_INSTRUCTION}`,
      },
      {
        role: "user",
        content: `Analyze this page and classify it.

URL: ${page.url}
Title: ${page.title}
Content (markdown):
${content}${focus}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content;
  if (!raw) {
    throw new Error("OpenAI returned empty classification");
  }

  const parsed = JSON.parse(raw) as PageClassification;
  if (
    typeof parsed.page_type !== "string" ||
    typeof parsed.funnel_stage !== "string"
  ) {
    throw new Error("Invalid classification JSON shape from model");
  }
  return parsed;
}
