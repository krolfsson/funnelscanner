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
        quality_notes: "Strong positioning; tighten proof near primary CTA.",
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
        quality_notes: "Good structure; missing comparison proof and urgency framing.",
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
        quality_notes: "Checkout is clear but trust + reassurance could be stronger mid-flow.",
      },
    },
  ];

  const mkPhase = (score: number, teaser: string) => ({
    score,
    teaser,
    recommendations: [
      "Tighten primary CTA clarity on the highest-intent pages.",
      "Add proof where decisions happen (pricing/checkout).",
      "Reduce steps between intent and conversion.",
    ],
    findings: [
      { type: "positive" as const, text: "Clear value proposition and readable layout.", url: pages[0].url },
      { type: "warning" as const, text: "Some high-intent pages lack strong proof near the CTA.", url: pages[1].url },
      { type: "negative" as const, text: "Checkout introduces avoidable friction mid-flow.", url: pages[2].url },
    ],
  });

  const funnel_analysis: FunnelAnalysis = {
    overall_score: 72,
    awareness: mkPhase(7, "Strong top-of-funnel clarity — next step is tightening proof density."),
    consideration: mkPhase(6, "Consideration path is readable — proof and urgency need alignment."),
    conversion: mkPhase(5, "Conversion path is close — friction and reassurance are the unlock."),
    retention: mkPhase(6, "Retention hooks exist — lifecycle sequencing can be sharper."),
  };

  const communication_map: CommunicationMap = {
    teaser: "Flows are partially covered — the biggest gap is consistent follow-through after intent spikes.",
    flows: [
      {
        channel: "email",
        name: "Welcome + nurture",
        status: "partial",
        priority: "high",
        recommendation: "Add a tighter bridge from signup intent to first value moment.",
        steps: [
          {
            step: 1,
            description: "Capture intent on homepage",
            existing_page: pages[0].url,
            action: "use_existing",
            note: "CTA exists — improve proof placement.",
          },
          {
            step: 2,
            description: "Explain pricing decision",
            existing_page: pages[1].url,
            action: "use_existing",
            note: "Needs stronger comparison proof.",
          },
          {
            step: 3,
            description: "Reduce checkout anxiety",
            existing_page: pages[2].url,
            action: "use_existing",
            note: "Add reassurance + microcopy at friction points.",
          },
        ],
      },
      {
        channel: "on_site",
        name: "On-site prompts",
        status: "missing",
        priority: "medium",
        recommendation: "Add lightweight prompts that connect browsing to the next best step.",
        steps: [
          {
            step: 1,
            description: "Intent-based prompt on pricing",
            existing_page: null,
            action: "create_new",
            note: "Not detected as a consistent pattern.",
          },
        ],
      },
    ],
  };

  const action_list: ActionList = {
    teaser: "Top wins cluster around proof placement, checkout reassurance, and lifecycle follow-through.",
    actions: [
      {
        rank: 1,
        action: "Strengthen proof near primary conversion CTAs",
        impact: "high",
        effort: "low",
        details:
          "Move testimonials, logos, and outcome metrics closer to the decision points on pricing and checkout.",
        related_flow: "Welcome + nurture",
        pages_involved: [pages[1].url, pages[2].url],
      },
      {
        rank: 2,
        action: "Reduce checkout friction and anxiety",
        impact: "high",
        effort: "medium",
        details:
          "Tighten copy at the shipping step and add reassurance (returns, delivery timelines) without adding new pages.",
        related_flow: "Welcome + nurture",
        pages_involved: [pages[2].url],
      },
      {
        rank: 3,
        action: "Improve lifecycle sequencing after signup",
        impact: "medium",
        effort: "medium",
        details:
          "Align email touchpoints to the pages users actually visit before purchase (pricing vs homepage).",
        related_flow: "Welcome + nurture",
        pages_involved: [pages[0].url],
      },
    ],
  };

  const specialist_focus: SpecialistFocus = {
    cro: [
      "Shipping step adds doubt — surface delivery/returns timelines without adding new pages.",
      "Proof is strong on the homepage but thin at pricing and checkout where decisions happen.",
      "Primary checkout CTA competes with secondary links — reduce escape routes on the last step.",
      "Align microcopy on form errors with the brand voice (less generic validation text).",
    ],
    crm: [
      "Welcome/nurture exists but the handoff from signup → first value is slower than it should be.",
      "Post-purchase and win-back sequences are not visible from the crawled pages (likely gaps).",
      "Lifecycle emails should mirror the pricing → checkout path users actually take.",
      "Add explicit segmentation triggers (cart, pricing visits) instead of one-size-fits-all nurture.",
    ],
    seo: [
      "Checkout lacks meta description — fix snippets for URLs that get shared or bookmarked.",
      "Open Graph is inconsistent — pricing misses OG tags while the homepage has them.",
      "Comparison content is strong for humans but headings could better match search intents.",
      "Add FAQ-style headings on high-intent pages where people compare plans.",
    ],
    content: [
      "Hero is clear, but the ‘why now’ and risk reversal are underplayed on the homepage.",
      "Pricing explains features, not outcomes — tighten outcome-led bullets next to tiers.",
      "Trust signals are uneven — bring testimonials/logos closer to claims that trigger doubt.",
      "Checkout copy is functional but cold — warm reassurance where anxiety spikes (payment).",
    ],
    business: [
      "Rank #1: move proof to decision points (pricing + checkout) — high impact, low effort.",
      "Rank #2: reduce checkout anxiety (shipping + returns microcopy) — high impact, medium effort.",
      "Rank #3: tighten lifecycle sequencing after signup — medium impact, medium effort.",
      "Ship #1–2 this week, then re-measure conversion on pricing → checkout.",
    ],
  };

  return { pages, classifications, funnel_analysis, communication_map, action_list, specialist_focus };
}
