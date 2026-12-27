# ARIA CARPET — Software Architecture & Multi-Phase Blueprint

## 1. Project Requirements Analysis

ARIA CARPET is an international luxury e-commerce platform for Persian carpets. Its architectural priorities are:

- **Editorial Luxury Presentation**: Calm, gallery-grade visual pacing inspired by architectural minimalism and traditional Persian vault geometry (derived from the supplied double-arch `ARIA CARPET` monogram).
- **RTL-First Internationalization**: Native Persian (`fa`, RTL) default, seamless Arabic (`ar`, RTL) support, and English (`en`, LTR) support using CSS logical properties (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`) and script-matched typography.
- **High-Specification Carpet Commerce**: Future catalog items require deep domain metadata beyond standard retail (origin city, knot density / Raj, warp/weft/pile composition, dimensions in metric & imperial, natural vs. synthetic dye documentation, provenance/authenticity certificates, and multi-angle high-resolution zoomable imagery).
- **Multi-Currency & International Fulfillment**: Export-ready pricing structure (IRR/EUR/USD/AED), insured global courier calculation, customs documentation metadata, and private consultation workflows for high-value pieces.
- **Zero Vendor Lock-in & Low Operating Cost**: Clean, modular, exportable TypeScript codebase deployable on free or low-cost modern hosting tiers.

---

## 2. Recommended Free / Low-Cost Technology Stack

| Layer | Recommended Choice | Why It Fits | Cost Profile |
| :--- | :--- | :--- | :--- |
| **Frontend (Phase 1)** | React 19 + TypeScript + Vite 8 + Tailwind CSS v4 | Ultra-fast build, zero runtime bloat, strict typing, native CSS logical properties for RTL/LTR. | Free (MIT) |
| **Future SSR / SEO Upgrade Path** | Next.js (App Router) or Astro + React Islands | Modular `src/components`, `src/i18n`, and `src/data` structure ports cleanly to Next.js/Astro when server-rendered SEO product pages are needed in Phase 2/3. | Free (MIT) |
| **Hosting & Edge CDN** | Cloudflare Pages or Vercel Hobby | Global CDN distribution covering Iran diaspora, Europe, Middle East, and North America with automatic SSL. | Free tier / Low-cost scale |
| **Headless CMS & Catalog (Phase 2)** | Sanity.io or Strapi (self-hosted) | Rich localized fields (`fa`, `en`, `ar`) for each carpet, structured spec schemas (knot density, dimensions, origin), and editorial journal content. | Free tier available |
| **Database & Auth (Phase 3)** | PostgreSQL (Supabase / Neon) or Firebase Firestore | Relational integrity suits inventory (one-of-a-kind carpets), multi-currency order ledgers, invoices, and role-based admin access. | Free tier available |
| **Media & Image Optimization (Phase 2)** | Cloudflare R2 + Image Transformations or Cloudinary | High-resolution zoomable carpet textures (front, weave back, fringe, room staging) with AVIF/WebP delivery and zero egress cost on R2. | Free tier / Pennies per GB |
| **Payments (Phase 3)** | Regional gateway (e.g. Zarinpal for Iran) + Stripe / wire-transfer invoice flow for international | Dual-rail checkout reflecting domestic vs. export buyers. High-value silk carpets also require an invoice/wire reservation option. | Transaction fee only |

---

## 3. Codebase Architecture (Modular & Exportable)

```text
src/
├── main.tsx                     # Application bootstrap
├── index.css                    # Tailwind v4 + semantic design tokens + typography utility classes
├── App.tsx                      # Root page composition wrapped in LocaleProvider
├── i18n/
│   ├── types.ts                 # Strictly typed translation contract
│   ├── index.ts                 # Registry of supported locales (fa, en, ar) & metadata
│   ├── LocaleContext.tsx        # Syncs <html lang/dir>, persists UI preference, number formatter
│   └── locales/
│       ├── fa.ts                # Persian (default, RTL)
│       ├── en.ts                # English (LTR)
│       └── ar.ts                # Arabic (RTL)
├── data/
│   └── phase1.ts                # Structural taxonomy slots, craftsmanship chapters, design token catalog
└── components/
    ├── ui/                      # Design-system primitives (Button, Container, BrandLogo, ArchMotif, SectionHeading)
    ├── layout/                  # Shell chrome (Navbar with 3-zone contract & mobile drawer, Footer)
    └── sections/                # Composable editorial bands (Hero, Collections, CollectionDrawer, Craftsmanship, DesignSystem)
```

---

## 4. Phased Implementation Roadmap

### Phase 1 — Completed Here
1. Visual identity, Obsidian/Alabaster/Bronze color tokens, and bilingual serif/sans typography system.
2. Responsive architectural homepage built around the supplied `ARIA CARPET` monogram.
3. Three-zone sticky navigation system with mobile drawer and live language switching.
4. Reusable UI primitives and clean modular folder architecture.
5. Native Persian RTL layout from day one (`<html lang="fa" dir="rtl">`).
6. Complete localization framework ready for English (`LTR`) and Arabic (`RTL`).
7. Desktop, tablet, and mobile responsive verification with zero fake products or fake backend calls.

### Phase 2 — Catalog, Real Assets & Product Experience (Awaiting Approval)
- Connect approved carpet photography and macro weave assets via CDN.
- Integrate real catalog schema (origin, knot density, material, dimensions, dye profile, certificate ID).
- Build faceted filtering, search, sorting, and zoomable Product Detail Page (PDP) with room-scale guidance.
- Implement server-side SEO routes, structured JSON-LD product data, and localized URL paths (`/fa`, `/en`, `/ar`).
  - *Note on OpenGraph / Social Crawlers*: Phase 1 updates `document.title`, `meta[name="description"]`, `og:title`, `og:description`, `og:locale`, and Twitter tags client-side when the active locale changes. Static social crawlers (WhatsApp, Telegram, X, LinkedIn) do not execute client-side JavaScript, so per-locale SSR or pre-rendered HTML routes are required for localized link previews.

### Phase 3 — Commerce Engine, Accounts & Fulfillment (Awaiting Approval)
- Provision database and secure authentication.
- Implement one-of-a-kind inventory reservation, cart persistence, multi-currency display, and quote/wire inquiry workflows.
- Integrate regional and international payment gateways and insured shipping estimators.
- Add administrative CMS panel for curating carpets, certificates, and international orders.

### Phase 4 — Editorial Journal, Performance & Launch Hardening
- Cultural journal covering weaving regions, natural dyes, and heirloom care.
- Automated accessibility audits, Core Web Vitals optimization, analytics without intrusive scripts, and international launch checklist.
