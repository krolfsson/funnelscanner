import { ScanResultClient } from "./ScanResultClient";

export default function ScanPage() {
  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-5xl px-6 py-10 sm:px-8 sm:py-12">
        <ScanResultClient />
      </div>
    </main>
  );
}
