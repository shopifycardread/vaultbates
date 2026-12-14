# VaultBates

**Permanent, 100% client-side PDF redaction and Bates stamping — in your browser.**

🔗 **Live app: https://vaultbates.pages.dev/**

VaultBates re-renders redacted pages at 200 DPI, burns solid-black boxes into the
raster, and embeds only the flattened image into the output PDF — so redacted text
is mathematically unrecoverable, not just covered. Bates numbering runs continuously
across whole production batches, with a machine-readable CSV/JSON audit log.

No servers. No uploads. No AI. Files never leave your device.

## Features

- **True permanent redaction** — 200 DPI raster burn; original text operators are never copied to the output
- **Bates stamping** — continuous numbering across a batch; prefix, padding, position, font, color, cover-page skip
- **Search & Redact** — SSN, email, phone, and custom keyword patterns across every page (Pro)
- **Audit logs** — per-file CSV + JSON redaction & Bates records (Pro)
- **Batch ZIP export** — multiple produced PDFs + logs in one download (Pro)
- **Offline / air-gapped** — fully functional after first load; license re-validation has a 30-day grace window

## Pricing

| Tier | Price |
|------|-------|
| Free | $0 — one document, up to 5 pages, manual redaction + Bates |
| Pro Annual | $99/yr (save 56%) — unlimited files & pages, Search & Redact, audit logs |
| Firm 5-Seat | $79/mo — 5 Pro seats, shared license, one checkout |

## Tech

Vite + React 19 + TypeScript + Tailwind CSS v4, with `pdfjs-dist` (bundled worker,
no CDN) and `pdf-lib`. The landing page is pre-rendered at build time
(`scripts/prerender.mjs`) so crawlers get the full HTML with zero client-side-only
content.

## Development

```bash
npm install
npm run dev      # local dev server
npm run build    # tsc + vite build + landing pre-render
```

Copy `.env.example` to `.env.local` for license-provider settings (Lemon Squeezy or
Polar). In dev, the key `VAULT-TEST-PRO` unlocks Pro without any network call.

## License

MIT. Built by [Ahmed Nayel](https://github.com/shopifycardread).
