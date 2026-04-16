import { LogoLink } from "./Logo";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-center px-6 sm:px-8">
        <LogoLink />
      </div>
    </header>
  );
}
