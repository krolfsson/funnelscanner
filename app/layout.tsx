import type { Metadata, Viewport } from "next";
import { Baloo_2 } from "next/font/google";
import localFont from "next/font/local";
import { SiteHeader } from "./components/SiteHeader";
import "./globals.css";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

const siftioWordmark = Baloo_2({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-wordmark",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");

export const viewport: Viewport = {
  themeColor: "#1E1B4B",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "FunnelScanner",
    template: "%s · FunnelScanner",
  },
  description:
    "Find funnel leaks and fast wins. We crawl your site, map pages to funnel stages, and deliver a consultant-led action plan.",
  applicationName: "FunnelScanner",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/icon.svg"],
    apple: ["/icon.svg"],
  },
  openGraph: {
    type: "website",
    siteName: "FunnelScanner",
    title: "FunnelScanner",
    description:
      "Find funnel leaks and fast wins. We crawl your site, map pages to funnel stages, and deliver a consultant-led action plan.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "FunnelScanner",
    description:
      "Find funnel leaks and fast wins. We crawl your site, map pages to funnel stages, and deliver a consultant-led action plan.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${siftioWordmark.variable} min-h-screen font-sans antialiased text-foreground`}
      >
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
