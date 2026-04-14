# FunnelScanner

Crawl a site, classify pages with an LLM, map them to funnel stages — prototype UI + `npm run scan:dev` CLI.

## Setup

Copy `.env.example` to `.env.local` and add `FIRECRAWL_API_KEY` and `OPENAI_API_KEY`.

## Dev

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## CLI scan

```bash
npm run scan:dev -- https://example.com --limit=10 --classify=3
```

Built with [Next.js](https://nextjs.org).
