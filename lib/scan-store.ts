import type { ScanMode, ScanRecord, SocialLinks } from "@/lib/scan-types";

const g = globalThis as unknown as { __funnelscannerScanStore?: Map<string, ScanRecord> };

function store(): Map<string, ScanRecord> {
  if (!g.__funnelscannerScanStore) {
    g.__funnelscannerScanStore = new Map();
  }
  return g.__funnelscannerScanStore;
}

export function createScan(
  pick: Pick<ScanRecord, "id" | "url"> & {
    mode?: ScanMode;
    flow_urls?: string[];
    social_links?: SocialLinks;
    focus_notes?: string;
  }
): ScanRecord {
  const now = new Date().toISOString();
  const record: ScanRecord = {
    ...pick,
    status: "pending",
    phaseLabel: "Queue: booting job…",
    progress: 5,
    createdAt: now,
    updatedAt: now,
  };
  store().set(pick.id, record);
  return record;
}

export function getScan(id: string): ScanRecord | undefined {
  return store().get(id);
}

export function patchScan(id: string, patch: Partial<ScanRecord>): ScanRecord | undefined {
  const cur = store().get(id);
  if (!cur) return undefined;
  const next: ScanRecord = {
    ...cur,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  store().set(id, next);
  return next;
}
