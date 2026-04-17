import { NextResponse } from "next/server";
import { getScan, patchScan } from "@/lib/scan-store";
import { runScanPipeline } from "@/lib/run-scan-pipeline";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  const { id } = context.params;
  const scan = getScan(id);
  if (!scan) {
    return NextResponse.json({ error: "404 — no scan for this id" }, { status: 404 });
  }
  return NextResponse.json(scan);
}

/**
 * Marks a scan as paid and re-runs the pipeline in deep mode.
 * Body: { "paid": true }
 */
export async function POST(req: Request, context: { params: { id: string } }) {
  const { id } = context.params;
  const scan = getScan(id);
  if (!scan) {
    return NextResponse.json({ error: "404 — no scan for this id" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body is not valid JSON" }, { status: 400 });
  }

  const paid =
    typeof body === "object" &&
    body !== null &&
    "paid" in body &&
    (body as { paid?: unknown }).paid === true;

  if (!paid) {
    return NextResponse.json({ error: "Send { \"paid\": true } to unlock deep crawl." }, { status: 400 });
  }

  patchScan(id, {
    paid: true,
    status: "pending",
    phaseLabel: "Unlocking deep crawl…",
    progress: 6,
    error: undefined,
  });

  void runScanPipeline(id).catch(() => {
    // Errors are persisted on the scan record; avoid unhandledRejection.
  });

  return NextResponse.json({ ok: true });
}
