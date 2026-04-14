/**
 * FunnelScanner dev CLI — Firecrawl crawl + optional OpenAI classification.
 *
 * Usage:
 *   npm run scan:dev -- https://example.com
 *   npm run scan:dev -- example.com --limit=15 --classify=5
 */

import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";

loadEnv({ path: resolve(process.cwd(), ".env.local") });
loadEnv({ path: resolve(process.cwd(), ".env") });

import { normalizeScanUrl } from "../lib/normalize-url";
import { crawlSite } from "../lib/crawl-site";
import { classifyPage } from "../lib/classify-page";

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  let limit = Number(process.env.SCAN_LIMIT ?? 10);
  let classify = Number(process.env.CLASSIFY_LIMIT ?? 3);

  for (const arg of argv) {
    if (arg.startsWith("--limit=")) {
      const n = Number(arg.slice("--limit=".length));
      if (Number.isFinite(n)) limit = Math.max(1, n);
    } else if (arg.startsWith("--classify=")) {
      const n = Number(arg.slice("--classify=".length));
      if (Number.isFinite(n)) classify = Math.max(0, n);
    } else if (!arg.startsWith("--")) {
      positional.push(arg);
    }
  }

  return { url: positional[0], limit, classify };
}

async function main() {
  const { url, limit, classify } = parseArgs(process.argv.slice(2));

  if (!url) {
    console.error(
      "Usage: npm run scan:dev -- <url> [--limit=10] [--classify=3]"
    );
    process.exit(1);
  }

  const startUrl = normalizeScanUrl(url);
  console.log(
    `\nFunnelScanner (dev)\n  Start URL: ${startUrl}\n  limit: ${limit}\n  OpenAI classify: ${classify} page(s)\n`
  );

  console.log("→ Firecrawl: crawling…\n");
  const pages = await crawlSite(startUrl, { limit, timeoutSeconds: 300 });
  console.log(`Found ${pages.length} page(s).\n`);

  pages.slice(0, 20).forEach((p, i) => {
    console.log(`${i + 1}. ${p.title}`);
    console.log(`   ${p.url}`);
  });
  if (pages.length > 20) {
    console.log(`   … and ${pages.length - 20} more\n`);
  }

  if (classify === 0) {
    console.log("\nDone (classification skipped).\n");
    return;
  }

  const slice = pages.slice(0, classify);
  console.log(`\n→ OpenAI: classifying first ${slice.length} page(s)…\n`);

  for (let i = 0; i < slice.length; i++) {
    const p = slice[i];
    process.stdout.write(`  [${i + 1}/${slice.length}] ${p.url} … `);
    try {
      const c = await classifyPage(p);
      console.log(`${c.funnel_stage} / ${c.page_type}`);
      console.log(
        `      CTA: ${c.has_cta} (${c.cta_type})  reviews: ${c.has_reviews}  email capture: ${c.has_email_signup}`
      );
      console.log(
        `      SEO meta: ${c.seo_basics.has_meta_description}  OG: ${c.seo_basics.has_og_tags}  H1: ${c.seo_basics.has_h1}`
      );
      console.log(`      Notes: ${c.quality_notes}\n`);
    } catch (e) {
      console.log("error");
      console.error(e);
    }
  }

  console.log("Done.\n");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
