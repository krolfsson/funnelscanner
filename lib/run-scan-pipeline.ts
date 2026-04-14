import { classifyPage } from "@/lib/classify-page";
import { analyzeFunnel } from "@/lib/analyze-funnel";
import { crawlSiteHttp } from "@/lib/crawl-site-http";
import { mapCommunication } from "@/lib/map-communication";
import { normalizeScanUrl } from "@/lib/normalize-url";
import { prioritizeActions } from "@/lib/prioritize-actions";
import { getScan, patchScan } from "@/lib/scan-store";
import type { PageClassificationRow } from "@/lib/scan-types";

const CLASSIFY_CAP = Math.min(
  50,
  Math.max(1, Number(process.env.SCAN_CLASSIFY_CAP || 12))
);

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

export async function runScanPipeline(scanId: string): Promise<void> {
  const initial = getScan(scanId);
  if (!initial) return;

  try {
    const startUrl = normalizeScanUrl(initial.url);

    patchScan(scanId, {
      status: "crawling",
      phaseLabel: "Crawling site (discovering pages)…",
      progress: 12,
    });

    const pages = await crawlSiteHttp(startUrl, {
      limit: Number(process.env.SCAN_CRAWL_LIMIT || 25),
      timeoutSeconds: 240,
      pollIntervalSeconds: 2,
    });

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
      const data = await classifyPage(page);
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
