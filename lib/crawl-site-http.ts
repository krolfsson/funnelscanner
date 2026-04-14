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

async function firecrawlJson(
  url: string,
  apiKey: string,
  init?: RequestInit
): Promise<unknown> {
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
  if (!res.ok) {
    const err =
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof (body as { error: unknown }).error === "string"
        ? (body as { error: string }).error
        : text.slice(0, 200);
    throw new Error(`Firecrawl ${res.status}: ${err}`);
  }
  return body;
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

export async function crawlSiteHttp(
  startUrl: string,
  options: { limit?: number; timeoutSeconds?: number; pollIntervalSeconds?: number } = {}
): Promise<CrawledPage[]> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new Error("Missing FIRECRAWL_API_KEY in environment");
  }

  const base = (process.env.FIRECRAWL_API_URL ?? DEFAULT_API).replace(/\/$/, "");
  const limit = options.limit ?? 100;
  const timeoutMs = (options.timeoutSeconds ?? 300) * 1000;
  const pollMs = Math.max(1000, (options.pollIntervalSeconds ?? 2) * 1000);

  const startBody = (await firecrawlJson(`${base}/v2/crawl`, apiKey, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: startUrl,
      limit,
      scrapeOptions: {
        formats: ["markdown"],
        onlyMainContent: true,
      },
    }),
  })) as { success?: boolean; id?: string; error?: string };

  if (!startBody.id) {
    throw new Error(startBody.error ?? "Firecrawl startade inte crawl-jobb");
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
