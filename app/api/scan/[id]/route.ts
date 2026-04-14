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
  return NextResponse.json(scan);
}
