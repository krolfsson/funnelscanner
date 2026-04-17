import { ensureTenActionsByImpact } from "@/lib/action-list-top10";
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
  const actions = ensureTenActionsByImpact(scan.action_list?.actions ?? []);
  const flows = scan.communication_map?.flows ?? [];

  const reco = (phase: FunnelPhaseKey) =>
    (fa ? fa[phase].recommendations ?? [] : []).map((r) => r.trim()).filter(Boolean);

  const cro: string[] = [];
  for (const t of takeFindings(fa?.conversion, ["negative", "warning"])) dedupePush(cro, t);
  for (const t of takeFindings(fa?.consideration, ["negative", "warning"])) dedupePush(cro, t);
  for (const r of reco("conversion")) dedupePush(cro, r);
  for (const a of actions.filter((x) => x.impact === "high")) dedupePush(cro, a.action);
  const croFb = [
    "Make it obvious what to click next between “interested” pages and checkout — fewer side paths.",
    "Next to pay and shipping, say clearly what happens with delivery, returns, and support.",
    "On the pages that matter for sales, the main button should be the one people notice first.",
  ];

  const crm: string[] = [];
  // CRM/Loyalty is hard to "observe" from a crawl. Prefer a must-have blueprint:
  // Which conversations must exist + exactly what they should link to / send traffic to.
  const mustHave = flows
    .filter((f) => f.channel === "email" || f.channel === "on_site" || f.channel === "paid_ads")
    .filter((f) => f.priority === "critical" || f.priority === "high")
    .slice(0, 10);

  for (const f of mustHave) {
    if (crm.length >= MAX) break;
    if (f.status !== "ready") {
      const firstLink =
        f.steps?.map((s) => s.link_to).find((x) => typeof x === "string" && x.length > 0) ?? null;
      const firstDest =
        f.steps?.map((s) => s.drive_traffic_to).find((x) => typeof x === "string" && x.length > 0) ?? null;
      const dest = firstDest || firstLink;
      const where = dest ? ` → send clicks to ${dest}` : "";
      const label = f.status === "missing" ? "Missing" : "Partial";
      dedupePush(crm, `${label}: ${f.name}${where}.`);
    }
  }

  // Add one retention insight if available, but keep it action-shaped.
  for (const r of reco("retention")) {
    if (crm.length >= MAX) break;
    dedupePush(crm, r);
  }

  // If we never see any on-site email capture across meaningful pages, call it out.
  const signupWeak = rows.filter((r) => !r.data.has_email_signup && r.data.funnel_stage !== "none");
  if (signupWeak.length && crm.length < MAX) {
    dedupePush(crm, `No clear email capture on ${signupWeak.length} key page(s) — add a signup surface where intent is highest.`);
  }

  const crmFb = [
    "Define the must-have conversations (welcome, browse/cart abandon, post‑purchase, win‑back, VIP) and pick the exact pages each email should drive to.",
    "If a flow exists but has weak destinations, fix the landing pages first (shipping/returns, product, collection, tracking).",
  ];

  const seo: string[] = [];
  if (rows.length) {
    const n = rows.length;
    const noMeta = rows.filter((r) => !r.data.seo_basics?.has_meta_description).length;
    const noOg = rows.filter((r) => !r.data.seo_basics?.has_og_tags).length;
    const noH1 = rows.filter((r) => !r.data.seo_basics?.has_h1).length;
    if (noMeta)
      dedupePush(
        seo,
        `${noMeta} of ${n} pages we saw have no short description for Google — start with the URLs that already get traffic.`
      );
    if (noOg)
      dedupePush(
        seo,
        `${noOg} of ${n} pages have no preview image/text for links — when someone shares a link it looks blank.`
      );
    if (noH1)
      dedupePush(
        seo,
        `${noH1} of ${n} pages have no clear main heading — pick one H1 that matches what people search for.`
      );
  }
  for (const r of rows) {
    if (seo.length >= MAX) break;
    const q = r.data.quality_notes?.trim();
    if (q && /seo|meta|heading|snippet|index/i.test(q)) dedupePush(seo, q);
  }
  for (const r of reco("awareness")) if (/meta|og|title|snippet|search|seo/i.test(r)) dedupePush(seo, r);
  const seoFb = [
    "Use the same pattern for page titles and short descriptions on product lists, product pages, and articles.",
    "On pages that already get visits, write the description like you’re answering the search in one line.",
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
    "At the top of the page, say what you sell and what to do next — someone new should get it in a few seconds.",
    "Put logos, numbers, or quotes right next to the claims that make people hesitate.",
  ];

  const business: string[] = [];
  if (scan.action_list?.teaser) dedupePush(business, scan.action_list.teaser);
  for (const a of actions.slice(0, 4)) {
    const ie =
      a.impact === "high" && a.effort === "low"
        ? " — big payoff, small job"
        : a.impact === "high"
          ? " — big payoff, more work"
          : "";
    dedupePush(business, `${a.action}${ie}`);
  }
  for (const r of reco("conversion")) dedupePush(business, r);
  for (const r of reco("consideration")) dedupePush(business, r);
  const businessFb = [
    "Pick one or two fixes that pay off fast and ship them this week, then run the scan again.",
    "Give each item an owner (site, email, ads) so it doesn’t sit in a doc nobody opens.",
  ];

  return {
    cro: padLens(cro, croFb),
    crm: padLens(crm, crmFb),
    seo: padLens(seo, seoFb),
    content: padLens(content, contentFb),
    business: padLens(business, businessFb),
  };
}
