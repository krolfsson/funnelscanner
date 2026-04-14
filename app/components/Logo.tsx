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
        className="text-[22px] leading-none tracking-[0.12em]"
        style={{ fontFamily: "var(--font-wordmark), var(--font-geist-sans), system-ui" }}
      >
        <span className="text-brand">FUNNEL</span>
        <span className="text-foreground">SCANNER</span>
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
