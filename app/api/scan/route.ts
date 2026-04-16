import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { normalizeScanUrl } from "@/lib/normalize-url";
import { runScanPipeline } from "@/lib/run-scan-pipeline";
import { createScan } from "@/lib/scan-store";
import type { ScanMode, SocialLinks } from "@/lib/scan-types";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const url =
    typeof body === "object" &&
    body !== null &&
    "url" in body &&
    typeof (body as { url: unknown }).url === "string"
      ? (body as { url: string }).url.trim()
      : "";

  if (!url) {
    return NextResponse.json({ error: "Send a `url` string in the body" }, { status: 400 });
  }

  const mode: ScanMode =
    typeof body === "object" &&
    body !== null &&
    "mode" in body &&
    (body as { mode?: unknown }).mode === "flows"
      ? "flows"
      : "domain";

  const flow_urlsRaw =
    typeof body === "object" && body !== null && "flow_urls" in body
      ? (body as { flow_urls?: unknown }).flow_urls
      : undefined;

  const flow_urls =
    Array.isArray(flow_urlsRaw) && flow_urlsRaw.length
      ? Array.from(
          new Set(
            flow_urlsRaw
              .filter((v): v is string => typeof v === "string")
              .map((v) => v.trim())
              .filter(Boolean)
          )
        ).slice(0, 8)
      : undefined;

  if (mode === "flows" && (!flow_urls || flow_urls.length === 0)) {
    return NextResponse.json(
      { error: "When mode is `flows`, send at least one non-empty string in `flow_urls`." },
      { status: 400 }
    );
  }

  const social_links: SocialLinks | undefined =
    typeof body === "object" &&
    body !== null &&
    "social_links" in body &&
    typeof (body as { social_links?: unknown }).social_links === "object" &&
    (body as { social_links?: unknown }).social_links !== null
      ? Object.fromEntries(
          Object.entries((body as { social_links: Record<string, unknown> }).social_links).flatMap(
            ([k, v]) => {
              if (typeof v !== "string") return [];
              const trimmed = v.trim();
              if (!trimmed) return [];
              if (k !== "tiktok" && k !== "instagram" && k !== "facebook" && k !== "linkedin") return [];
              return [[k, trimmed]];
            }
          )
        )
      : undefined;

  const rawFocus =
    typeof body === "object" &&
    body !== null &&
    "focus_notes" in body &&
    typeof (body as { focus_notes?: unknown }).focus_notes === "string"
      ? (body as { focus_notes: string }).focus_notes.trim()
      : "";

  const focus_notes =
    rawFocus.length > 0 ? rawFocus.slice(0, 800) : undefined;

  try {
    normalizeScanUrl(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid URL";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const id = randomUUID();
  createScan({ id, url, mode, flow_urls, social_links, focus_notes });

  void runScanPipeline(id).catch(() => {
    // Errors are persisted on the scan record; avoid unhandledRejection.
  });

  return NextResponse.json({ id });
}
