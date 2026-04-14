import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { normalizeScanUrl } from "@/lib/normalize-url";
import { runScanPipeline } from "@/lib/run-scan-pipeline";
import { createScan } from "@/lib/scan-store";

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

  try {
    normalizeScanUrl(url);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid URL";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const id = randomUUID();
  createScan({ id, url });

  void runScanPipeline(id).catch(() => {
    // Errors are persisted on the scan record; avoid unhandledRejection.
  });

  return NextResponse.json({ id });
}
