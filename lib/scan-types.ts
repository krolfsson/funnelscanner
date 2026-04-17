import type { CrawledPage } from "@/lib/crawl-map";
import type { PageClassification } from "@/lib/classify-page";

export type ScanStatus =
  | "pending"
  | "crawling"
  | "classifying"
  | "analyzing"
  | "mapping"
  | "prioritizing"
  | "complete"
  | "failed";

export type PageClassificationRow = {
  url: string;
  title: string;
  data: PageClassification;
};

export type FunnelFinding = {
  type: "positive" | "warning" | "negative";
  text: string;
  url?: string;
};

export type FunnelPhaseAnalysis = {
  score: number; // 0-10
  findings: FunnelFinding[];
  recommendations: string[];
  teaser: string;
};

export type FunnelAnalysis = {
  overall_score: number; // 0-100
  awareness: FunnelPhaseAnalysis;
  consideration: FunnelPhaseAnalysis;
  conversion: FunnelPhaseAnalysis;
  retention: FunnelPhaseAnalysis;
};

export type CommunicationMapStep = {
  step: number;
  description: string;
  /** Primary page the step should link to / send traffic to. */
  link_to?: string | null;
  /** If this step is about driving traffic (ads/on-site), what destination page should be the target. */
  drive_traffic_to?: string | null;
  /** What event/audience starts this step (e.g. "signup", "viewed product", "abandoned cart"). */
  trigger?: string;
  existing_page: string | null;
  action: "use_existing" | "create_new";
  note: string;
};

export type CommunicationMapFlow = {
  channel: "email" | "paid_ads" | "on_site" | string;
  name: string;
  status: "ready" | "partial" | "missing";
  priority: "critical" | "high" | "medium" | "low";
  /**
   * We usually can't observe "what emails exist" from a crawl; this map is primarily a blueprint.
   * evidence=inferred means "based on best practice + the pages we saw".
   */
  evidence?: "observed" | "inferred";
  steps: CommunicationMapStep[];
  recommendation: string;
};

export type CommunicationMap = {
  flows: CommunicationMapFlow[];
  teaser: string;
};

export type ActionItem = {
  rank: number;
  action: string;
  impact: "high" | "medium" | "low";
  effort: "high" | "medium" | "low";
  details: string;
  related_flow?: string;
  pages_involved?: string[];
};

export type ActionList = {
  actions: ActionItem[];
  teaser: string;
};

/** 3–4 improvement-focused bullets per specialist lens (UI scorecard). */
export type SpecialistFocus = {
  cro: string[];
  crm: string[];
  seo: string[];
  content: string[];
  business: string[];
};

export type SocialPlatform = "tiktok" | "instagram" | "facebook" | "linkedin";

export type SocialLinks = Partial<Record<SocialPlatform, string>>;

export type ScanMode = "domain" | "flows";

export type ScanRecord = {
  id: string;
  url: string;
  /** Scan mode: full domain crawl vs explicit flow URLs */
  mode?: ScanMode;
  /** Optional explicit flow URLs to always include (signup, checkout, pricing, etc.) */
  flow_urls?: string[];
  /** Optional client notes: what to prioritize in crawl + AI review */
  focus_notes?: string;
  status: ScanStatus;
  phaseLabel: string;
  progress: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
  paid?: boolean;
  social_links?: SocialLinks;
  pages_found?: number;
  pages?: CrawledPage[];
  classifications?: PageClassificationRow[];
  funnel_analysis?: FunnelAnalysis;
  communication_map?: CommunicationMap;
  action_list?: ActionList;
  /** Optional; otherwise client derives bullets from funnel + crawl data. */
  specialist_focus?: SpecialistFocus;
};
