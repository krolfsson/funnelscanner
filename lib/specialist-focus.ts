import type { FunnelAnalysis, ScanRecord, SpecialistFocus } from "@/lib/scan-types";

type FunnelPhaseKey = "awareness" | "consideration" | "conversion" | "retention";

const MAX = 4;
const MIN = 3;

function dedupePush(out: string[], s: string | undefined | null) {
  const t = (s ?? "").trim();
  if (t.length < 6) return;
  if (out.some((x) => x.toLowerCase() === t.toLowerCase())) return;
  out.push(t);
}

function takeFindings(
  phase: FunnelAnalysis["conversion"] | undefined,
  kinds: Array<"negative" | "warning" | "positive">
): string[] {
  if (!phase) return [];
  const out: string[] = [];
  for (const f of phase.findings ?? []) {
    if (kinds.includes(f.type)) dedupePush(out, f.text);
    if (out.length >= MAX) break;
  }
  return out;
}

function padLens(out: string[], fallbacks: string[]): string[] {
  const merged: string[] = [];
  for (const x of out) dedupePush(merged, x);
  for (const f of fallbacks) {
    dedupePush(merged, f);
    if (merged.length >= MAX) return merged.slice(0, MAX);
  }
  let i = 0;
  while (merged.length < MIN && fallbacks.length && i < 12) {
    merged.push(fallbacks[i % fallbacks.length]);
    i++;
  }
  return merged.slice(0, MAX);
}

export function deriveSpecialistFocus(scan: ScanRecord): SpecialistFocus {
  const fa = scan.funnel_analysis;
  const rows = scan.classifications ?? [];
  const actions = scan.action_list?.actions ?? [];
  const flows = scan.communication_map?.flows ?? [];

  const reco = (phase: FunnelPhaseKey) =>
    (fa ? fa[phase].recommendations ?? [] : []).map((r) => r.trim()).filter(Boolean);

  const cro: string[] = [];
  for (const t of takeFindings(fa?.conversion, ["negative", "warning"])) dedupePush(cro, t);
  for (const t of takeFindings(fa?.consideration, ["negative", "warning"])) dedupePush(cro, t);
  for (const r of reco("conversion")) dedupePush(cro, r);
  for (const a of actions.filter((x) => x.impact === "high")) dedupePush(cro, a.action);
  const croFb = [
    "Tighten the path from consideration pages to checkout (fewer dead ends).",
    "Add reassurance microcopy next to payment and shipping decisions.",
    "Make the primary conversion action visually dominant above the fold on key pages.",
  ];

  const crm: string[] = [];
  for (const t of takeFindings(fa?.retention, ["negative", "warning"])) dedupePush(crm, t);
  for (const r of reco("retention")) dedupePush(crm, r);
  for (const f of flows) {
    if (f.status === "missing" || f.status === "partial") {
      dedupePush(crm, f.recommendation || `${f.name}: strengthen this lifecycle touchpoint.`);
    }
    if (crm.length >= MAX) break;
  }
  const signupWeak = rows.filter((r) => !r.data.has_email_signup && r.data.funnel_stage !== "none");
  if (signupWeak.length)
    dedupePush(
      crm,
      `${signupWeak.length} page(s) lack a clear email capture — add a lightweight signup path where intent is high.`
    );
  const crmFb = [
    "Sequence post-signup emails to mirror the pages users visit before buying.",
    "Add explicit win-back or nurture branches where flows are partial or missing.",
  ];

  const seo: string[] = [];
  if (rows.length) {
    const n = rows.length;
    const noMeta = rows.filter((r) => !r.data.seo_basics?.has_meta_description).length;
    const noOg = rows.filter((r) => !r.data.seo_basics?.has_og_tags).length;
    const noH1 = rows.filter((r) => !r.data.seo_basics?.has_h1).length;
    if (noMeta) dedupePush(seo, `${noMeta}/${n} sampled pages are missing meta descriptions — fix high-traffic URLs first.`);
    if (noOg) dedupePush(seo, `${noOg}/${n} pages lack Open Graph tags — improve link previews on social + search.`);
    if (noH1) dedupePush(seo, `${noH1}/${n} pages are missing a clear H1 — align one primary heading with search intent.`);
  }
  for (const r of rows) {
    if (seo.length >= MAX) break;
    const q = r.data.quality_notes?.trim();
    if (q && /seo|meta|heading|snippet|index/i.test(q)) dedupePush(seo, q);
  }
  for (const r of reco("awareness")) if (/meta|og|title|snippet|search|seo/i.test(r)) dedupePush(seo, r);
  const seoFb = [
    "Standardize title + meta patterns for templates (PLP, PDP, blog).",
    "Add concise, intent-matched descriptions on pages that rank or receive direct traffic.",
  ];

  const content: string[] = [];
  for (const t of takeFindings(fa?.awareness, ["negative", "warning"])) dedupePush(content, t);
  for (const t of takeFindings(fa?.consideration, ["negative", "warning"])) dedupePush(content, t);
  for (const r of reco("awareness")) dedupePush(content, r);
  for (const r of reco("consideration")) dedupePush(content, r);
  for (const r of rows) {
    if (content.length >= MAX) break;
    const q = r.data.quality_notes?.trim();
    if (q && (r.data.funnel_stage === "awareness" || r.data.funnel_stage === "consideration"))
      dedupePush(content, q);
  }
  const contentFb = [
    "Tighten hero copy so the offer and next step are obvious in under 5 seconds.",
    "Add proof (logos, outcomes, reviews) adjacent to claims that drive consideration.",
  ];

  const business: string[] = [];
  if (scan.action_list?.teaser) dedupePush(business, scan.action_list.teaser);
  for (const a of actions.slice(0, 4)) dedupePush(business, `${a.action} (${a.impact} impact · ${a.effort} effort)`);
  for (const r of reco("conversion")) dedupePush(business, r);
  for (const r of reco("consideration")) dedupePush(business, r);
  const businessFb = [
    "Ship the top 1–2 high-impact / low-effort fixes this week, then re-scan.",
    "Align owners per action (CRO vs lifecycle vs SEO) so work does not stall.",
  ];

  return {
    cro: padLens(cro, croFb),
    crm: padLens(crm, crmFb),
    seo: padLens(seo, seoFb),
    content: padLens(content, contentFb),
    business: padLens(business, businessFb),
  };
}
