import Firecrawl from "@mendable/firecrawl-js";
import type { CrawlJob, Document } from "@mendable/firecrawl-js";
import { mapFirecrawlDocument, type CrawledPage } from "@/lib/crawl-map";

export type { CrawledPage } from "@/lib/crawl-map";

function documentToPage(doc: Document): CrawledPage | null {
  return mapFirecrawlDocument(doc);
}

/** Crawl via officiellt SDK (används av `npm run scan:dev` i Node). */
export async function crawlSite(
  startUrl: string,
  options: { limit?: number; timeoutSeconds?: number; onlyMainContent?: boolean } = {}
): Promise<CrawledPage[]> {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new Error("Missing FIRECRAWL_API_KEY in environment");
  }

  const client = new Firecrawl({ apiKey });
  const limit = options.limit ?? 100;
  const timeout = options.timeoutSeconds ?? 300;
  const onlyMainContent = options.onlyMainContent ?? true;

  const job: CrawlJob = await client.crawl(startUrl, {
    limit,
    timeout,
    pollInterval: 2,
    scrapeOptions: {
      formats: ["markdown"],
      onlyMainContent,
    },
  });

  if (job.status === "failed") {
    throw new Error("Firecrawl crawl failed (status failed)");
  }

  const pages: CrawledPage[] = [];
  for (const doc of job.data) {
    const page = documentToPage(doc);
    if (page) pages.push(page);
  }
  return pages;
}
