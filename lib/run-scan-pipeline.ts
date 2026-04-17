import { classifyPage } from "@/lib/classify-page";
import { analyzeFunnel } from "@/lib/analyze-funnel";
import type { CrawledPage } from "@/lib/crawl-map";
import { ensureTenActionsByImpact } from "@/lib/action-list-top10";
import { buildSiftioTestDemoPayload, isSiftioTestDemoInput } from "@/lib/demo-scan";
import { crawlSiteHttp } from "@/lib/crawl-site-http";
import { fetchDrillDownFlowPages, mergeCrawledPagesByUrl } from "@/lib/drill-down-flow-pages";
import { fetchUrlAsMinimalCrawledPage } from "@/lib/minimal-fetch-page";
import { mapCommunication } from "@/lib/map-communication";
import { normalizeScanUrl } from "@/lib/normalize-url";
import { prioritizeActions } from "@/lib/prioritize-actions";
import { getScan, patchScan } from "@/lib/scan-store";
import type { PageClassificationRow } from "@/lib/scan-types";

const CLASSIFY_CAP = Math.min(
  50,
  Math.max(1, Number(process.env.SCAN_CLASSIFY_CAP || 12))
);

function isInsufficientCreditsError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /402|insufficient credits/i.test(msg);
}

function shouldSkipClassification(url: string): boolean {
  try {
    const p = new URL(url).pathname.toLowerCase();
    return (
      p.endsWith(".xml") ||
      p.endsWith(".txt") ||
      p.endsWith(".json") ||
      p.endsWith("robots.txt")
    );
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSiftioTestDemoScan(scanId: string, displayUrl: string): Promise<void> {
  const payload = buildSiftioTestDemoPayload();
  const { pages, classifications, funnel_analysis, communication_map, specialist_focus } = payload;
  const action_list = {
    ...payload.action_list,
    actions: ensureTenActionsByImpact(payload.action_list.actions),
  };

  patchScan(scanId, {
    status: "crawling",
    phaseLabel: "Demo mode: building SIFTIOTEST scorecard (no crawl)…",
    progress: 18,
    pages_found: pages.length,
    pages,
  });
  await sleep(250);

  patchScan(scanId, {
    status: "classifying",
    phaseLabel: "Demo mode: injecting sample page classifications…",
    progress: 42,
    pages_found: pages.length,
    pages,
    classifications,
  });
  await sleep(250);

  patchScan(scanId, {
    status: "analyzing",
    phaseLabel: "Demo mode: injecting sample funnel analysis…",
    progress: 62,
    pages_found: pages.length,
    pages,
    classifications,
    funnel_analysis,
  });
  await sleep(200);

  patchScan(scanId, {
    status: "mapping",
    phaseLabel: "Demo mode: injecting sample communication map…",
    progress: 78,
    pages_found: pages.length,
    pages,
    classifications,
    funnel_analysis,
    communication_map,
  });
  await sleep(200);

  patchScan(scanId, {
    status: "prioritizing",
    phaseLabel: "Demo mode: injecting sample prioritized actions…",
    progress: 92,
    pages_found: pages.length,
    pages,
    classifications,
    funnel_analysis,
    communication_map,
    action_list,
  });
  await sleep(150);

  patchScan(scanId, {
    status: "complete",
    phaseLabel: `Demo report ready — ${displayUrl} (no Firecrawl / no OpenAI)`,
    progress: 100,
    pages_found: pages.length,
    pages,
    classifications,
    funnel_analysis,
    communication_map,
    action_list,
    specialist_focus,
    paid: true,
  });
}

export async function runScanPipeline(scanId: string): Promise<void> {
  const initial = getScan(scanId);
  if (!initial) return;

  try {
    const startUrl = normalizeScanUrl(initial.url);
    const demo = isSiftioTestDemoInput({ url: initial.url, flow_urls: initial.flow_urls });
    if (demo) {
      await runSiftioTestDemoScan(scanId, startUrl);
      return;
    }

    const scanMode = initial.mode ?? "domain";
    const flowUrls = (initial.flow_urls ?? []).filter(Boolean);
    const focusNotes = initial.focus_notes?.trim();
    const deep = Boolean(initial.paid);

    patchScan(scanId, {
      status: "crawling",
      phaseLabel:
        scanMode === "flows"
          ? deep
            ? "Fetching specified flow URLs (deep)…"
            : "Fetching specified flow URLs…"
          : deep
            ? "Crawling site (deep, full-page)…"
            : "Crawling site (discovering pages)…",
      progress: 12,
    });

    let usedFirecrawlFallback = false;
    let pages: CrawledPage[] = [];

    if (scanMode === "flows" && flowUrls.length > 0) {
      const collected: CrawledPage[] = [];
      for (const raw of flowUrls) {
        const single = await fetchUrlAsMinimalCrawledPage(raw);
        if (single) collected.push(single);
      }
      if (!collected.length) {
        throw new Error("No flow URLs could be fetched — check that they are reachable pages.");
      }
      pages = collected;
    } else {
      try {
        pages = await crawlSiteHttp(startUrl, {
          // Lower default keeps Firecrawl credit use down (402 = insufficient credits).
          limit: deep
            ? Number(process.env.SCAN_CRAWL_LIMIT_PAID || process.env.SCAN_CRAWL_LIMIT || 16)
            : Number(process.env.SCAN_CRAWL_LIMIT || 8),
          timeoutSeconds: 240,
          onlyMainContent: !deep,
          // Slightly slower polling reduces 429 (req/min) on small Firecrawl plans.
          pollIntervalSeconds: Math.max(
            2,
            Number(process.env.FIRECRAWL_POLL_INTERVAL_SECONDS ?? 4)
          ),
        });
      } catch (e) {
        const disableFb = process.env.SCAN_DISABLE_FIRECRAWL_FALLBACK === "1";
        if (disableFb || !isInsufficientCreditsError(e)) {
          throw e;
        }
        const single = await fetchUrlAsMinimalCrawledPage(startUrl);
        if (!single) {
          throw e;
        }
        pages = [single];
        usedFirecrawlFallback = true;
        patchScan(scanId, {
          phaseLabel:
            "Limited mode: Firecrawl has no credits — using homepage fetch only. Top up at firecrawl.dev/pricing for a full crawl.",
          progress: 14,
          pages_found: 1,
          pages,
        });
      }
    }

    // Extra single-page scrapes cost credits; default 0 — set SCAN_DRILL_DOWN_MAX=3–6 when you have budget.
    const drillMax =
      usedFirecrawlFallback || scanMode === "flows"
        ? 0
        : deep
          ? Math.max(0, Math.min(18, Number(process.env.SCAN_DRILL_DOWN_MAX_PAID ?? process.env.SCAN_DRILL_DOWN_MAX ?? 6)))
          : Math.max(0, Math.min(12, Number(process.env.SCAN_DRILL_DOWN_MAX ?? 0)));
    if (drillMax > 0) {
      patchScan(scanId, {
        phaseLabel: "Drilling into key flows (cart, checkout, forms)…",
        progress: 16,
        pages_found: pages.length,
        pages,
      });
      const extra = await fetchDrillDownFlowPages(startUrl, pages, { maxExtra: drillMax });
      pages = mergeCrawledPagesByUrl(pages, extra);
    }

    patchScan(scanId, {
      status: "classifying",
      phaseLabel: "AI structuring (classifying each page)…",
      progress: 28,
      pages_found: pages.length,
      pages,
    });

    const toClassify = pages
      .filter((p) => !shouldSkipClassification(p.url))
      .slice(0, CLASSIFY_CAP);

    const classifications: PageClassificationRow[] = [];

    if (toClassify.length === 0) {
      patchScan(scanId, {
        status: "complete",
        phaseLabel: "Ship it — nothing to classify",
        progress: 100,
        classifications: [],
      });
      return;
    }

    for (let i = 0; i < toClassify.length; i++) {
      const page = toClassify[i];
      const data = await classifyPage(page, { focusNotes });
      classifications.push({ url: page.url, title: page.title, data });

      const pct = 28 + Math.round((32 * (i + 1)) / toClassify.length);
      patchScan(scanId, {
        progress: Math.min(pct, 95),
        phaseLabel: `AI structuring (${i + 1}/${toClassify.length})`,
        classifications: [...classifications],
      });
    }

    patchScan(scanId, {
      status: "analyzing",
      phaseLabel: "Funnel + SEO audit (site-level analysis)…",
      progress: 66,
      classifications,
    });

    const funnelAnalysis = await analyzeFunnel({
      siteUrl: initial.url,
      classifiedPages: classifications,
      focusNotes,
    });

    patchScan(scanId, {
      status: "mapping",
      phaseLabel: "Communication map (matching pages to flows)…",
      progress: 82,
      funnel_analysis: funnelAnalysis,
    });

    const commsMap = await mapCommunication({
      siteUrl: initial.url,
      classifiedPages: classifications,
      funnelAnalysis,
      focusNotes,
    });

    patchScan(scanId, {
      status: "prioritizing",
      phaseLabel: "Ranking actions (impact × effort)…",
      progress: 94,
      communication_map: commsMap,
    });

    const actionList = await prioritizeActions({
      funnelAnalysis,
      communicationMap: commsMap,
      focusNotes,
    });

    patchScan(scanId, {
      status: "complete",
      phaseLabel: "Report ready",
      progress: 100,
      classifications,
      funnel_analysis: funnelAnalysis,
      communication_map: commsMap,
      action_list: actionList,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    patchScan(scanId, {
      status: "failed",
      phaseLabel: "Hard fail",
      progress: 0,
      error: message,
    });
  }
}
