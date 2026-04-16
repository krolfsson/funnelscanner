import Link from "next/link";

type LogoProps = {
  /** Full wordmark + mark, or icon only */
  variant?: "full" | "mark";
  className?: string;
};

export function LogoMark() {
  // Deprecated: SVG mark removed from UI per branding update.
  return null;
}

export function Logo({ variant = "full", className = "" }: LogoProps) {
  if (variant === "mark") {
    return null;
  }

  return (
    <span className={`inline-flex items-center ${className}`}>
      <span
        className="text-[30px] leading-none tracking-[0.04em] font-semibold text-brand"
        style={{ fontFamily: "var(--font-wordmark), system-ui, -apple-system, BlinkMacSystemFont" }}
      >
        Siftio
      </span>
    </span>
  );
}

export function LogoLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`group inline-flex items-center transition-opacity hover:opacity-90 ${className}`}
    >
      <Logo />
    </Link>
  );
}
