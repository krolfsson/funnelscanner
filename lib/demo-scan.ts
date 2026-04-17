import type { CrawledPage } from "@/lib/crawl-map";
import type {
  ActionList,
  CommunicationMap,
  FunnelAnalysis,
  PageClassificationRow,
  SpecialistFocus,
} from "@/lib/scan-types";

export function isSiftioTestDemoInput(input: { url: string; flow_urls?: string[] }): boolean {
  if (/SIFTIOTEST/i.test(input.url)) return true;
  return Boolean(input.flow_urls?.some((u) => /SIFTIOTEST/i.test(u)));
}

export function buildSiftioTestDemoPayload(): {
  pages: CrawledPage[];
  classifications: PageClassificationRow[];
  funnel_analysis: FunnelAnalysis;
  communication_map: CommunicationMap;
  action_list: ActionList;
  specialist_focus: SpecialistFocus;
} {
  const pages: CrawledPage[] = [
    {
      url: "https://demo.siftio.test/",
      title: "Homepage",
      markdown:
        "# Siftio demo homepage\n\nClear hero, strong CTA, but checkout path is not obvious from pricing.",
    },
    {
      url: "https://demo.siftio.test/pricing",
      title: "Pricing",
      markdown:
        "# Pricing\n\nPlans are readable, but comparison table lacks proof and urgency cues near primary CTA.",
    },
    {
      url: "https://demo.siftio.test/checkout",
      title: "Checkout",
      markdown:
        "# Checkout\n\nForm is clean, but shipping step introduces friction and trust signals are thin.",
    },
  ];

  const classifications: PageClassificationRow[] = [
    {
      url: pages[0].url,
      title: pages[0].title,
      data: {
        page_type: "landing_page",
        funnel_stage: "awareness",
        has_cta: true,
        cta_type: "signup",
        has_social_proof: true,
        has_email_signup: true,
        has_reviews: false,
        seo_basics: { has_meta_description: true, has_og_tags: true, has_h1: true },
        quality_notes: "People get what you sell; add a proof line or logo row right by the main button.",
      },
    },
    {
      url: pages[1].url,
      title: pages[1].title,
      data: {
        page_type: "guide",
        funnel_stage: "consideration",
        has_cta: true,
        cta_type: "contact",
        has_social_proof: false,
        has_email_signup: false,
        has_reviews: false,
        seo_basics: { has_meta_description: true, has_og_tags: false, has_h1: true },
        quality_notes: "Easy to read; add one comparison row (who each plan is for) and a plain “why buy now” line.",
      },
    },
    {
      url: pages[2].url,
      title: pages[2].title,
      data: {
        page_type: "checkout_page",
        funnel_stage: "conversion",
        has_cta: true,
        cta_type: "buy",
        has_social_proof: false,
        has_email_signup: false,
        has_reviews: false,
        seo_basics: { has_meta_description: false, has_og_tags: false, has_h1: true },
        quality_notes: "Form is fine; say more about delivery, returns, and who to contact if something breaks.",
      },
    },
  ];

  const mkPhase = (score: number, teaser: string) => ({
    score,
    teaser,
    recommendations: [
      "Say in one sentence what you want the visitor to do next on your busiest pages.",
      "Put reviews, logos, or a short result line right where people choose a plan or pay.",
      "Count clicks from “I’m interested” to “paid” and remove steps that don’t need to be there.",
    ],
    findings: [
      { type: "positive" as const, text: "Homepage explains the offer quickly and the layout is easy to scan.", url: pages[0].url },
      { type: "warning" as const, text: "Pricing page doesn’t show enough “others like me” proof next to the buy button.", url: pages[1].url },
      { type: "negative" as const, text: "Checkout still makes people pause — shipping and trust copy feel thinner than the rest.", url: pages[2].url },
    ],
  });

  const funnel_analysis: FunnelAnalysis = {
    overall_score: 72,
    awareness: mkPhase(7, "People understand what you sell; you can still make the first screen feel safer with proof."),
    consideration: mkPhase(6, "Browsing and comparing works; help people decide with clearer comparisons and reasons to act."),
    conversion: mkPhase(5, "You’re close to a smooth buy flow — the last steps need clearer delivery, returns, and support info."),
    retention: mkPhase(6, "You’ve started repeat visits and email; tighten what happens in the first week after signup."),
  };

  const communication_map: CommunicationMap = {
    teaser:
      "Email after signup is partly there; what’s missing is the same story from the site (pricing → checkout) showing up in the inbox.",
    flows: [
      {
        channel: "email",
        name: "Welcome + follow-up",
        status: "partial",
        priority: "high",
        recommendation: "Send 2–3 short emails after signup that repeat the same promise and next step they saw on the site.",
        steps: [
          {
            step: 1,
            description: "Homepage: confirm what they signed up for",
            existing_page: pages[0].url,
            action: "use_existing",
            note: "Button exists — add one proof line next to it.",
          },
          {
            step: 2,
            description: "Pricing: help them pick a plan",
            existing_page: pages[1].url,
            action: "use_existing",
            note: "Add a simple “this plan if you…” row and one customer quote.",
          },
          {
            step: 3,
            description: "Checkout: calm last-minute worry",
            existing_page: pages[2].url,
            action: "use_existing",
            note: "Say delivery time, return window, and how to reach a human in plain language.",
          },
        ],
      },
      {
        channel: "on_site",
        name: "Small nudges on the site",
        status: "missing",
        priority: "medium",
        recommendation: "On pricing, try one honest banner or line (“Most teams pick X because…”) that points to checkout.",
        steps: [
          {
            step: 1,
            description: "Short nudge on pricing when someone scrolls",
            existing_page: null,
            action: "create_new",
            note: "We didn’t see a steady pattern in the crawl — worth adding if you want more people to finish.",
          },
        ],
      },
    ],
  };

  const action_list: ActionList = {
    teaser:
      "Ten moves ordered by payoff: tighten proof and checkout first, then lifecycle and SEO hygiene, then the longer-run brand and analytics habits.",
    actions: [
      {
        rank: 1,
        action: "Put proof next to the buy buttons on pricing and checkout",
        impact: "high",
        effort: "low",
        details:
          "Move one testimonial, a logo row, or a single number (e.g. “4.8/5”) up against the main button on those two URLs.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[1].url, pages[2].url],
      },
      {
        rank: 2,
        action: "Rewrite the scary parts of checkout (shipping + payment)",
        impact: "high",
        effort: "medium",
        details:
          "Add 2–3 short lines: when it ships, how returns work, and what to do if the card fails — no new pages needed.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[2].url],
      },
      {
        rank: 3,
        action: "Match post-signup emails to what they actually viewed",
        impact: "high",
        effort: "medium",
        details:
          "If they came from pricing, the first email should talk plans; if from homepage, repeat the main promise then point to pricing.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[0].url],
      },
      {
        rank: 4,
        action: "Add one on-site nudge from pricing to checkout",
        impact: "high",
        effort: "medium",
        details:
          "A single honest line (“Most teams pick Pro because…”) above the fold on pricing with a clear button to checkout.",
        related_flow: "Small nudges on the site",
        pages_involved: [pages[1].url],
      },
      {
        rank: 5,
        action: "Fix meta + link previews on checkout and pricing",
        impact: "medium",
        effort: "low",
        details:
          "Short descriptions and OG tags so search and shares don’t look empty on the URLs people pass around.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[1].url, pages[2].url],
      },
      {
        rank: 6,
        action: "Add FAQ-style headings on the plan comparison",
        impact: "medium",
        effort: "low",
        details:
          "Use the questions support already hears (“Can I cancel?”, “Do you invoice?”) as H2s with one-paragraph answers.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[1].url],
      },
      {
        rank: 7,
        action: "Tighten homepage hero: offer, proof, one next step",
        impact: "medium",
        effort: "medium",
        details:
          "First screen should say what you sell, show one proof strip, and repeat the same CTA you use in paid campaigns.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[0].url],
      },
      {
        rank: 8,
        action: "Instrument a simple funnel from pricing view to purchase",
        impact: "medium",
        effort: "high",
        details:
          "Events or goals for pricing → add to cart (if any) → checkout started → purchase so you can see where drop-off moves after copy changes.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[1].url, pages[2].url],
      },
      {
        rank: 9,
        action: "Document tone rules for forms and error states",
        impact: "low",
        effort: "low",
        details:
          "Checkout and account errors should sound like your brand, not the browser default — one short style note for devs and copy.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[2].url],
      },
      {
        rank: 10,
        action: "Quarterly sweep of stale promos and footers",
        impact: "low",
        effort: "low",
        details:
          "Remove expired codes and old campaign lines sitewide so nobody hits a dead promise after you ship the bigger fixes.",
        related_flow: "Welcome + follow-up",
        pages_involved: [pages[0].url, pages[1].url],
      },
    ],
  };

  const specialist_focus: SpecialistFocus = {
    cro: [
      "People stall at shipping because it doesn’t say when the box leaves or how returns work — add two plain sentences.",
      "Homepage has proof; pricing and checkout don’t — copy one strong proof block down to those pages.",
      "Checkout still shows a lot of links that compete with “Pay” — hide or move the ones that aren’t for buyers.",
      "Error messages under the form still sound like the default system text — rewrite them in your normal brand voice.",
    ],
    crm: [
      "After signup the first useful thing should arrive fast; right now the gap feels a bit long.",
      "We don’t see clear “you already bought” or “come back” emails from the crawl — worth checking if they exist off-site.",
      "Emails should repeat the same path people took on the site: homepage story → pricing choice → checkout.",
      "Split the list lightly: one track for people who only saw pricing, another for people who almost paid.",
    ],
    seo: [
      "Checkout has no short Google blurb — write one line that says what you sell and who it’s for.",
      "Homepage has link-preview tags; pricing doesn’t — add the same so shares and Slack unfurls look intentional.",
      "Headings are fine for reading but a bit generic for search — use the words people actually type.",
      "On the plan-compare page, add questions as headings (“Can I cancel?”, “Do you invoice?”) that match real searches.",
    ],
    content: [
      "Homepage says what you do but not why act today or what happens if it’s wrong — add one line for each.",
      "Pricing lists features; add one line per tier that says who it’s for and what outcome they get.",
      "Proof is strong in one place and missing in another — keep the same level of “others trust us” near every big claim.",
      "Checkout reads like a form, not a person — one friendly line before card entry lowers drop-off.",
    ],
    business: [
      "Do #1 first: proof by the buttons on pricing + checkout — quick change, usually visible in metrics.",
      "Then #2: plain shipping/returns/payment help on checkout — a bit more writing, same page.",
      "Then #3: emails that match what they clicked — medium lift, fewer confused unsubscribes.",
      "Ship #1 and #2 this week, watch checkout completion, then tweak #3.",
    ],
  };

  return { pages, classifications, funnel_analysis, communication_map, action_list, specialist_focus };
}
