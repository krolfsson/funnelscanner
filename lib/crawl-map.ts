/** Normaliserad sida från Firecrawl (SDK eller HTTP). */
export type CrawledPage = {
  url: string;
  title: string;
  markdown: string;
  description?: string;
};

export type FirecrawlScrapeDocument = {
  markdown?: string;
  summary?: string;
  metadata?: {
    title?: string;
    description?: string;
    sourceURL?: string;
    url?: string;
    ogUrl?: string;
    ogTitle?: string;
  };
};

export function mapFirecrawlDocument(doc: FirecrawlScrapeDocument): CrawledPage | null {
  const url =
    doc.metadata?.sourceURL ?? doc.metadata?.url ?? doc.metadata?.ogUrl;
  if (!url) return null;

  let title = doc.metadata?.title ?? doc.metadata?.ogTitle;
  if (!title) {
    try {
      const path = new URL(url).pathname;
      title = path !== "/" ? path : url;
    } catch {
      title = url;
    }
  }

  const markdown = doc.markdown ?? doc.summary ?? "";

  return {
    url,
    title: typeof title === "string" ? title : url,
    markdown,
    description: doc.metadata?.description,
  };
}
