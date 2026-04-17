/**
 * Firecrawl crawl via HTTP (fetch) — används i Next API routes så Webpack
 * inte ska bundla firecrawl/undici (samma problem som GET / 500 i dev).
 */
import {
  mapFirecrawlDocument,
  type CrawledPage,
  type FirecrawlScrapeDocument,
} from "@/lib/crawl-map";

const DEFAULT_API = "https://api.firecrawl.dev";

type CrawlStatusBody = {
  success?: boolean;
  status?: string;
  data?: FirecrawlScrapeDocument[];
  next?: string | null;
  error?: string;
};

function parse429WaitMs(res: Response, rawText: string): number {
  const h = res.headers.get("retry-after");
  if (h && /^\d+$/.test(h.trim())) {
    const sec = Math.min(120, Math.max(5, parseInt(h.trim(), 10)));
    return sec * 1000;
  }
  const m =
    rawText.match(/retry after\s+(\d+)\s*s/i) ||
    rawText.match(/retry after\s+(\d+)\s*seconds/i);
  if (m) {
    const sec = Math.min(120, Math.max(5, parseInt(m[1], 10)));
    return sec * 1000;
  }
  return 60_000;
}

async function firecrawlJson(
  url: string,
  apiKey: string,
  init?: RequestInit
): Promise<unknown> {
  const max429Retries = Math.min(
    6,
    Math.max(0, Number(process.env.FIRECRAWL_MAX_429_RETRIES ?? 4))
  );

  for (let attempt = 0; attempt <= max429Retries; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        ...(init?.headers as Record<string, string>),
      },
    });
    const text = await res.text();
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : {};
    } catch {
      throw new Error(`Firecrawl: ogiltigt JSON-svar (${res.status})`);
    }

    if (res.ok) {
      return body;
    }

    const err =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : text.slice(0, 200);

    if (res.status === 429 && attempt < max429Retries) {
      const waitMs = parse429WaitMs(res, text);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }

    if (res.status === 402 || /insufficient credits/i.test(err)) {
      throw new Error(
        "Firecrawl: insufficient credits (402). Top up at https://firecrawl.dev/pricing — or lower cost with SCAN_CRAWL_LIMIT=5–8 and SCAN_DRILL_DOWN_MAX=0 (env / Vercel)."
      );
    }

    if (res.status === 429) {
      throw new Error(
        "Firecrawl: rate limited (429) — too many requests per minute on your plan. Wait ~1 minute and run again, or upgrade at https://firecrawl.dev/pricing for higher limits. (Topping up credits alone does not always raise RPM.)"
      );
    }

    throw new Error(`Firecrawl ${res.status}: ${err}`);
  }

  throw new Error("Firecrawl: unexpected end of retry loop");
}

async function aggregateNextPages(
  apiKey: string,
  firstNext: string,
  initial: FirecrawlScrapeDocument[]
): Promise<FirecrawlScrapeDocument[]> {
  const docs = [...initial];
  let current: string | null | undefined = firstNext;
  let guard = 0;
  while (current && guard < 200) {
    guard += 1;
    const payload = (await firecrawlJson(current, apiKey)) as CrawlStatusBody;
    if (!payload.success) break;
    for (const d of payload.data ?? []) {
      docs.push(d);
    }
    current = payload.next ?? null;
  }
  return docs;
}

function crawlStartLimitFallbacks(primary: number): number[] {
  const raw = [primary, Math.min(primary, 8), 5, 3].map((n) => Math.max(1, Math.floor(n)));
  const out: number[] = [];
  for (const n of raw) {
    if (!out.includes(n)) out.push(n);
  }
  return out;
}

function isInsufficientCreditsError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /402|insufficient credits/i.test(msg);
}

export async function crawlSiteHttp(
  startUrl: string,
  options: {
    limit?: number;
    timeoutSeconds?: number;
    pollIntervalSeconds?: number;
    onlyMainContent?: boolean;
  } = {}
): Promise<CrawledPage[]> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new Error("Missing FIRECRAWL_API_KEY in environment");
  }

  const base = (process.env.FIRECRAWL_API_URL ?? DEFAULT_API).replace(/\/$/, "");
  const limit = options.limit ?? 100;
  const timeoutMs = (options.timeoutSeconds ?? 300) * 1000;
  const pollMs = Math.max(1000, (options.pollIntervalSeconds ?? 2) * 1000);
  const onlyMainContent = options.onlyMainContent ?? true;

  const limits = crawlStartLimitFallbacks(limit);
  let startBody: { success?: boolean; id?: string; error?: string } | undefined;
  let lastStartErr: Error | undefined;
  for (const tryLimit of limits) {
    try {
      startBody = (await firecrawlJson(`${base}/v2/crawl`, apiKey, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: startUrl,
          limit: tryLimit,
          scrapeOptions: {
            formats: ["markdown"],
            onlyMainContent,
          },
        }),
      })) as { success?: boolean; id?: string; error?: string };
      if (startBody.id && startBody.success !== false) {
        break;
      }
      lastStartErr = new Error(startBody.error ?? "Firecrawl start misslyckades");
      if (!isInsufficientCreditsError(lastStartErr) || tryLimit === limits[limits.length - 1]) {
        throw lastStartErr;
      }
      startBody = undefined;
      continue;
    } catch (e) {
      lastStartErr = e instanceof Error ? e : new Error(String(e));
      if (!isInsufficientCreditsError(lastStartErr) || tryLimit === limits[limits.length - 1]) {
        throw lastStartErr;
      }
      startBody = undefined;
    }
  }

  if (!startBody?.id) {
    throw lastStartErr ?? new Error("Firecrawl startade inte crawl-jobb");
  }
  if (startBody.success === false) {
    throw new Error(startBody.error ?? "Firecrawl start misslyckades");
  }

  const jobId = startBody.id;
  const started = Date.now();
  let last: CrawlStatusBody | undefined;

  while (Date.now() - started < timeoutMs) {
    last = (await firecrawlJson(`${base}/v2/crawl/${jobId}`, apiKey)) as CrawlStatusBody;
    if (last.success === false) {
      throw new Error(last.error ?? "Firecrawl status misslyckades");
    }
    const st = last.status;
    if (st === "completed" || st === "failed" || st === "cancelled") {
      break;
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }

  if (!last) {
    throw new Error("Firecrawl: inget svar");
  }

  if (last.status !== "completed" && last.status !== "failed" && last.status !== "cancelled") {
    throw new Error("Firecrawl: timeout — jobbet hann inte bli klart");
  }

  if (last.status === "failed" || last.status === "cancelled") {
    throw new Error(`Firecrawl crawl ${last.status}`);
  }

  let rawDocs = [...(last.data ?? [])];
  if (last.next) {
    rawDocs = await aggregateNextPages(apiKey, last.next, rawDocs);
  }

  const pages: CrawledPage[] = [];
  for (const doc of rawDocs) {
    const p = mapFirecrawlDocument(doc);
    if (p) pages.push(p);
  }
  return pages;
}

type ScrapeResponse = {
  success?: boolean;
  data?: FirecrawlScrapeDocument | FirecrawlScrapeDocument[];
  document?: FirecrawlScrapeDocument;
  error?: string;
};

/**
 * Single-page scrape (used to drill into checkout / signup / contact flows
 * discovered from the main crawl markdown).
 */
export async function scrapePageHttp(url: string): Promise<CrawledPage | null> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new Error("Missing FIRECRAWL_API_KEY in environment");
  }

  const base = (process.env.FIRECRAWL_API_URL ?? DEFAULT_API).replace(/\/$/, "");

  const body = (await firecrawlJson(`${base}/v2/scrape`, apiKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      formats: ["markdown"],
      onlyMainContent: true,
    }),
  })) as ScrapeResponse;

  if (body.success === false) {
    return null;
  }

  const raw = body.data ?? body.document;
  const doc = Array.isArray(raw) ? raw[0] : raw;
  if (!doc || typeof doc !== "object") {
    return null;
  }

  return mapFirecrawlDocument(doc);
}
