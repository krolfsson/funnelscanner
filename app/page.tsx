import { ScanStartForm } from "./components/ScanStartForm";

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-5xl px-4 pb-24 pt-16 sm:px-6 sm:pt-20">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            Live crawl · LLM layer
          </p>
          <p className="mt-2 text-xs font-medium text-foreground/70">
            + Human funnel expertise (so it’s not just “AI vibes”)
          </p>
          <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-brand sm:text-[2.5rem] sm:leading-tight">
            X-ray your funnel — for real
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-foreground/80">
            Drop a domain. We crawl it, run pages through a model, and map them to awareness → consideration →
            conversion → retention.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-xl">
          <div className="rounded-2xl border border-slate-200/90 bg-surface p-6 shadow-card sm:p-8">
            <p className="mb-4 text-center text-sm font-semibold text-foreground">
              Run a scan
            </p>
            <ScanStartForm />
          </div>
        </div>

        <div className="mt-10" />
      </div>
    </main>
  );
}
