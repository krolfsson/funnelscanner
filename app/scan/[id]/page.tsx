import { ScanResultClient } from "./ScanResultClient";

export default function ScanPage() {
  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#f5f5f7]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
        <ScanResultClient />
      </div>
    </main>
  );
}
