import type { CrawledPage } from "@/lib/crawl-map";
import { scrapePageHttp } from "@/lib/crawl-site-http";

const FLOW_SEGMENTS =
  /checkout|check-?out|kassa|betal|cart|basket|bag|payment|pay|order|thank|tack|signup|sign-?up|register|subscribe|newsletter|contact|kontakt|demo|book|booking|appointment|quote|lead|form|wizard|onboarding|apply|request|trial|login|log-?in|sign-?in|account|billing|password|reset|lead-?gen|boka|ansokan|anmalan/i;

function normalizeScanOrigin(startUrl: string): URL {
  const u = /^https?:\/\//i.test(startUrl) ? startUrl : `https://${startUrl}`;
  return new URL(u);
}

function urlKey(u: string): string {
  try {
    const x = new URL(u);
    const path = x.pathname.replace(/\/+$/, "") || "/";
    return `${x.hostname.toLowerCase()}${path.toLowerCase()}${x.search}`;
  } catch {
    return u.toLowerCase();
  }
}

function scorePathname(pathname: string): number {
  const p = pathname.toLowerCase();
  if (!FLOW_SEGMENTS.test(p)) return 0;
  let s = 2;
  if (/checkout|kassa|betal|payment|pay|order|cart|basket|bag/.test(p)) s += 3;
  if (/thank|tack|confirmation|complete|success/.test(p)) s += 1;
  if (/signup|sign-?up|register|subscribe|newsletter|form|lead|quote|demo|book|booking|boka/.test(p)) s += 2;
  if (/login|log-?in|sign-?in|account|billing|password/.test(p)) s += 1;
  return s;
}

function collectMarkdownLinks(
  markdown: string,
  pageUrl: string,
  origin: URL,
  out: Map<string, { href: string; score: number }>
) {
  const linkRe = /\[([^\]]*)\]\(([^)]+)\)/g;
  let m: RegExpExecArray | null;
  while ((m = linkRe.exec(markdown)) !== null) {
    const href = m[2].trim().split(/\s+/)[0];
    if (!href || href.startsWith("#") || href.toLowerCase().startsWith("mailto:")) continue;

    let abs: string;
    try {
      if (/^https?:\/\//i.test(href)) {
        abs = href;
      } else if (href.startsWith("/")) {
        abs = new URL(href, origin).toString();
      } else if (href.startsWith("?")) {
        abs = new URL(href, pageUrl).toString();
      } else {
        continue;
      }
    } catch {
      continue;
    }

    let u: URL;
    try {
      u = new URL(abs);
    } catch {
      continue;
    }

    if (u.hostname.toLowerCase() !== origin.hostname.toLowerCase()) continue;
    if (!["http:", "https:"].includes(u.protocol)) continue;

    const score = scorePathname(u.pathname);
    if (score <= 0) continue;

    const hrefNorm = u.toString();
    const key = urlKey(hrefNorm);
    const prev = out.get(key);
    if (!prev || score > prev.score) out.set(key, { href: hrefNorm, score });
  }

  const bareUrlRe = /https?:\/\/[^\s\])"'<>]+/gi;
  while ((m = bareUrlRe.exec(markdown)) !== null) {
    const abs = m[0].replace(/[),.;]+$/g, "");
    try {
      const u = new URL(abs);
      if (u.hostname.toLowerCase() !== origin.hostname.toLowerCase()) continue;
      const score = scorePathname(u.pathname);
      if (score <= 0) continue;
      const hrefNorm = u.toString();
      const key = urlKey(hrefNorm);
      const prev = out.get(key);
      if (!prev || score > prev.score) out.set(key, { href: hrefNorm, score });
    } catch {
      continue;
    }
  }
}

/**
 * After the broad crawl, follow high-signal same-origin URLs (cart/checkout/forms/etc.)
 * with lightweight single-page scrapes so the AI sees more of the sales flow.
 */
export async function fetchDrillDownFlowPages(
  startUrl: string,
  pages: CrawledPage[],
  opts: { maxExtra?: number; delayMs?: number } = {}
): Promise<CrawledPage[]> {
  const maxExtra = Math.max(0, Math.min(12, opts.maxExtra ?? 6));
  // Space scrapes apart to avoid 429 on low RPM plans (override with SCAN_DRILL_DOWN_DELAY_MS).
  const delayMs = Math.max(0, opts.delayMs ?? Number(process.env.SCAN_DRILL_DOWN_DELAY_MS ?? 21_000));
  if (maxExtra === 0 || pages.length === 0) return [];

  const origin = normalizeScanOrigin(startUrl);
  const existing = new Set(pages.map((p) => urlKey(p.url)));
  const scored = new Map<string, { href: string; score: number }>();

  for (const p of pages) {
    collectMarkdownLinks(p.markdown ?? "", p.url, origin, scored);
  }

  const candidates = Array.from(scored.values())
    .filter(({ href }) => !existing.has(urlKey(href)))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxExtra * 2);

  const out: CrawledPage[] = [];
  for (const { href: url } of candidates) {
    if (out.length >= maxExtra) break;
    try {
      const page = await scrapePageHttp(url);
      if (page && page.markdown && page.markdown.trim().length > 40) {
        if (!existing.has(urlKey(page.url))) {
          existing.add(urlKey(page.url));
          out.push(page);
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (/402|insufficient credits/i.test(msg)) {
        break;
      }
    }
    if (delayMs > 0) {
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  return out;
}

export function mergeCrawledPagesByUrl(base: CrawledPage[], extra: CrawledPage[]): CrawledPage[] {
  const seen = new Set<string>();
  const merged: CrawledPage[] = [];
  for (const p of [...base, ...extra]) {
    const k = urlKey(p.url);
    if (seen.has(k)) continue;
    seen.add(k);
    merged.push(p);
  }
  return merged;
}
