import type { CrawledPage } from "@/lib/crawl-map";

/**
 * Last-resort crawl when Firecrawl returns 402 (no credits): one page from plain HTTP.
 * Content is rough plain text — good enough for a thin preview / classification.
 */
export async function fetchUrlAsMinimalCrawledPage(startUrl: string): Promise<CrawledPage | null> {
  const url = /^https?:\/\//i.test(startUrl) ? startUrl : `https://${startUrl}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 18_000);
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "User-Agent": "FunnelScanner/1.0 (https://funnelscanner; limited crawl fallback)",
        Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const finalUrl = res.url || url;

    const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
    const title = titleMatch?.[1]?.replace(/\s+/g, " ").trim() || finalUrl;

    const metaDescription =
      html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i)?.[1]?.trim() ||
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*name=["']description["'][^>]*>/i)?.[1]?.trim() ||
      "";

    const body = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 55_000);

    // Some important flow pages (booking/checkout) are JS-heavy and render mostly client-side,
    // leaving very little visible text in raw HTML. Keep them anyway so flows-mode doesn't hard-fail.
    if (body.length < 40 && !metaDescription && title.length < 4) return null;

    return {
      url: finalUrl,
      title,
      markdown: `# ${title}\n\n${metaDescription ? `${metaDescription}\n\n` : ""}${body}`,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}
