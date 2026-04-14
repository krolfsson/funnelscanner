import { ScanStartForm } from "./components/ScanStartForm";

export default function Home() {
  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-background">
      <div className="mx-auto max-w-5xl px-6 pb-8 pt-8 sm:px-8 sm:pb-14 sm:pt-12">
        <div className="mx-auto flex max-w-2xl flex-col items-center text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
            Live crawl · LLM layer · Human experience
          </p>
          <h1 className="mt-3 text-balance text-3xl font-semibold tracking-tight text-brand sm:text-[2.5rem] sm:leading-tight">
            Find the leaks in your funnel — and the fastest wins to fix them.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-foreground/80">
            Drop a domain. We crawl it, run pages through a model, and map them to awareness → consideration →
            conversion → retention.
          </p>
          <ul className="mx-auto mt-2 w-full max-w-md space-y-1.5 text-left text-xs leading-relaxed text-foreground/70">
            <li className="flex gap-2">
              <span className="w-4 text-center text-emerald-600">✓</span>
              <span>
                <span className="font-semibold text-foreground/80">OpenAI</span> drafts the analysis.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="w-4 text-center text-emerald-600">✓</span>
              <span>
                <span className="font-semibold text-foreground/80">Anthropic Claude</span> provides an independent second opinion.
              </span>
            </li>
            <li className="flex gap-2">
              <span className="w-4 text-center text-emerald-600">✓</span>
              <span>
                <span className="font-semibold text-foreground/80">OpenAI</span> reconciles both into a premium{" "}
                <span className="font-semibold text-foreground/80">2‑sentence</span> executive summary.
              </span>
            </li>
          </ul>

          <div className="mx-auto mt-5 w-full max-w-xl rounded-2xl border border-slate-200/90 bg-surface p-4 shadow-card sm:p-6">
            <ScanStartForm />
            <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-200 bg-background/40">
              <div className="grid grid-cols-[78px_minmax(0,1fr)_96px] border-b border-slate-200 px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/60 sm:grid-cols-[96px_minmax(0,1fr)_132px] sm:px-4">
                <div>Plan</div>
                <div>Includes</div>
                <div className="text-right">Price</div>
              </div>

              <div className="grid grid-cols-[78px_minmax(0,1fr)_96px] px-3 py-3 text-left sm:grid-cols-[96px_minmax(0,1fr)_132px] sm:px-4">
                <div className="pr-2 sm:pr-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
                    Free
                  </p>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-emerald-600 sm:text-xl">
                    Preview
                  </p>
                </div>

                <div className="px-2 sm:px-3">
                  <ul className="space-y-1.5 text-xs text-foreground/80">
                    <li className="flex gap-2">
                      <span className="w-4 text-center text-emerald-600">✓</span>
                      <span>Awareness preview + score</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="w-4 text-center text-red-600">✕</span>
                      <span className="text-foreground/60">55 min consultancy walkthrough</span>
                    </li>
                  </ul>
                </div>

                <div className="pl-2 text-right sm:pl-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
                    0 SEK
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-emerald-600 sm:text-3xl">
                    Free
                  </p>
                </div>
              </div>

              <div className="mx-3 h-px bg-slate-200 sm:mx-4" />

              <div className="grid grid-cols-[78px_minmax(0,1fr)_96px] px-3 py-3 text-left sm:grid-cols-[96px_minmax(0,1fr)_132px] sm:px-4">
                <div className="pr-2 sm:pr-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
                    Full
                  </p>
                  <p className="mt-1 text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                    Full analysis
                  </p>
                </div>

                <div className="px-2 sm:px-3">
                  <ul className="space-y-1.5 text-xs text-foreground/80">
                    <li className="flex gap-2">
                      <span className="w-4 text-center text-emerald-600">✓</span>
                      <span>All funnel phases + comms map + action plan</span>
                    </li>
                    <li className="flex gap-2">
                      <span className="w-4 text-center text-emerald-600">✓</span>
                      <span>55 min consultancy walkthrough</span>
                    </li>
                  </ul>
                </div>

                <div className="pl-2 text-right sm:pl-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-foreground/60">
                    One-time
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                    7 990 SEK
                  </p>
                </div>
              </div>

              <div className="pointer-events-none absolute left-1/3 top-1/2 hidden h-[80%] w-px -translate-y-1/2 bg-foreground/80 opacity-80 sm:block" />
              <div className="pointer-events-none absolute left-2/3 top-1/2 hidden h-[80%] w-px -translate-y-1/2 bg-foreground/80 opacity-80 sm:block" />
            </div>
          </div>

          <div className="mx-auto mt-4 w-full max-w-xl rounded-2xl border border-slate-200/90 bg-surface p-4 text-left shadow-card sm:mt-5 sm:p-6">
            <p className="text-base font-semibold text-brand sm:text-lg">
              What you get (premium, consultant-led)
            </p>
            <p className="mt-1 text-xs leading-relaxed text-foreground/70">
              Built by CRM + business development consultants with 10 years of experience.
            </p>

            <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-foreground/85">
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">Live crawl</span> — we discover your key pages and extract clean,
                  readable content.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">AI structuring</span> — every page is classified by funnel stage and
                  page type.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">Funnel + SEO audit</span> — we score gaps like meta descriptions,
                  Open Graph, H1s, CTAs, and proof.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">Communication map</span> — we map pages to flows (welcome, cart,
                  post‑purchase, retargeting) and identify what’s missing.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">Prioritized action plan</span> — impact × effort ranking so you know
                  the fastest wins first.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-0.5 w-5 shrink-0 text-center text-emerald-600">✓</span>
                <span>
                  <span className="font-semibold">Free preview</span> instantly — then unlock the full report by paying
                  or reaching out. A 55 min walkthrough is included.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </main>
  );
}
