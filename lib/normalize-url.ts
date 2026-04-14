/**
 * Accepts user input like "example.com" or "https://example.com/path"
 * and returns a canonical https URL suitable for crawling.
 */
export function normalizeScanUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Empty string — paste at least a domain");
  }

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    throw new Error(`Parse error — "${input}" is not a valid URL`);
  }

  if (!parsed.hostname || parsed.hostname.includes("..")) {
    throw new Error(`Bad hostname: ${parsed.hostname}`);
  }

  parsed.hash = "";
  return parsed.toString();
}
