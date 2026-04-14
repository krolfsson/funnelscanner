import { NextResponse } from "next/server";
import { getScan } from "@/lib/scan-store";

export async function GET(
  _req: Request,
  context: { params: { id: string } }
) {
  const { id } = context.params;
  const scan = getScan(id);
  if (!scan) {
    return NextResponse.json({ error: "404 — no scan for this id" }, { status: 404 });
  }

  return NextResponse.json({
    id: scan.id,
    status: scan.status,
    progress: scan.progress,
    phaseLabel: scan.phaseLabel,
    pages_found: scan.pages_found,
    error: scan.error,
  });
}
