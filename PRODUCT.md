# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

SERVIO is a multi-role hybrid service and spare-part marketplace serving three primary user groups across Indonesia (`lang="id"`):

1. **Customers & Public Visitors:** Individuals and households discovering verified technical services, diagnosing equipment issues via AI discovery, ordering spare parts from retail merchants, tracking field visits/shipments, approving service quotations, and managing digital warranties and S-Pay refunds.
2. **Business Partners:**
   - **Service Providers (`SERVICE_PROVIDER`):** Workshops and technical service businesses managing service offerings, worker assignments, warranties, bookings, and S-Pay settlements.
   - **Field Workers (`WORKER_TECHNICIAN`):** Technicians executing on-site inspections, logging proof photos, managing material/spare-part requests, and following safety SOPs.
   - **Retail Merchants (`MERCHANT`):** Spare-part stores managing product catalogs, variants, batch stocks, store orders, shipping settings, warranty claims, and settlements.
   - **B2B Suppliers (`SUPPLIER`):** Principal wholesale distributors fulfilling merchant purchase orders, inventory, shipping, and returns.
3. **Internal Operations & Executive Governance:**
   - **Admin Operations (`ADMIN_OPERATIONS`) & Staff Onboarding:** Platform moderation for taxonomy, products, services, users, partner registration applications, and after-sales oversight.
   - **Finance & Payment Ops (`FINANCE_PAYMENT_OPS`):** Payment monitoring, escrow/reconciliation, payouts, refunds, fee structures, and affiliate accounting.
   - **Customer Support (`CUSTOMER_SUPPORT`):** Tripartite mediation, dispute resolution, live case chat, and SLA monitoring.
   - **CEO / Product Owner (`CEO_PRODUCT_OWNER`):** Executive KPIs, revenue governance, policy/pricing versioning, internal team oversight, and AI/platform health.
   - **Developer Observability (`/dev`):** Isolated diagnostic console for health, telemetry, logs, audits, and sync inspection.

## Product Purpose

SERVIO unifies standardized technical repair/maintenance services, authentic spare-part commerce, and post-service digital warranty protection under one trustworthy platform. Success means customers can diagnose a problem, book a verified technician or order compatible parts transparently without hidden fees, and every operational role can complete complex daily workflows quickly without visual clutter or guesswork.

## Positioning

- **Hybrid Service + Parts Ecosystem:** Bridges on-site repair services (`05B` order flow: survey/diagnosis -> transparent quotation approval -> execution -> proof -> BAST completion) with authentic spare-part fulfillment (`05A` retail & B2B wholesale).
- **Escrow & Digital Warranty Protection:** Funds are held securely in escrow until customer confirmation, backed by digital 30-90 day warranty cards and structured tripartite dispute mediation.
- **Assistive AI Diagnostics:** Guides customers from symptoms (text/photo/video) toward suitable service categories and compatible catalog parts while keeping human approval and backend policies as the authority.

## Operating Context

- **Primary Usage Scenes:**
  - *Public & Customer:* Mobile-first and desktop browsing, home/field booking, live chat, real-time tracking, and checkout flows used on phones (`360px–430px`) as well as laptops (`1280px–1440px`).
  - *Business & Ops Dashboards:* Task-oriented desktop workspaces (`RoleSidebar` + `Navbar`) that must also collapse cleanly onto mobile screens for merchants, providers, and field technicians on the move.
- **Architecture:** Next.js App Router (`frontend/`) communicating with 10 domain microservices via `/api/v1/*` rewrites (`identity`, `category`, `product`, `service`, `order-barang`, `finance`, `order-jasa`, `after-sales`, `chat`, `notification`), plus local AI diagnosis routes (`/api/ai/*`). Backend API contracts and domain state adapters (`src/lib/*`, `src/features/*`) remain authoritative.

## Capabilities and Constraints

- **Backend Authority Preservation:** UI components are strictly presentation and interaction layers; API routes, payload schemas, auth gates, and state transitions must stay intact.
- **Explicit Domain States:** Loading, empty, error, permission denied, offline, stale, locked, processing, and confirmation states must remain truthful — never invent fake fallback revenue or static badges when API data is absent.
- **Production Auth Hygiene:** Development-only quick-login helpers must never ship active to non-development environments; `servio_mobile/` is a separate project outside web scope.

## Brand Commitments

- **Product Name & Tagline:** `SERVIO — More Than Service, A Better Everyday` (Indonesian primary copy, `lang="id"`).
- **Master Assets (Preserved):**
  - Brand logo: `/brand/logo.png` (`frontend/public/brand/logo.png`) and S-Pay badge `/brand/logo-Spay.png` — must not be recolored, rotated, or distorted.
  - Self-hosted local fonts (`frontend/src/fonts/`): `Sora` (headings/KPIs), `Plus Jakarta Sans` (body/UI controls/tables), `Satisfy` (wordmark `Servio` script only).
  - Icon family: `@phosphor-icons/react` across the entire web app (`Regular`, `Duotone`, `Fill` selectively; never mix icon libraries or use raw Unicode/emoji as UI icons).
- **Binding Visual Direction (Confirmed with User):**
  - Clean pure white `#FFFFFF` page canvas across all public and dashboard pages.
  - Moderate, standard proportions across desktop and mobile — neither oversized/ballooned cards nor cramped micro-layouts.
  - Consistent typography hierarchy across desktop and mobile, restrained 3-level shadows, and no gratuitous glass/backdrop-blur overlays on solid white cards.

## Evidence on Hand

- Existing frontend architecture blueprint (`docs/Front end/PRD_FRONTEND.md`) and design intent documentation (`docs/Front end/SERVIO_DESIGN_SYSTEM_FINAL.md`).
- Live codebase inventory: 166 `page.tsx` routes, 116 shared components, and 70+ feature modules under `frontend/src/`.
- Pre-existing audited defects recorded in `.impeccable/audit/2026-12-29T12-22-14Z__frontend.md` (no fabricated customer quotes, benchmarks, or mock metrics).

## Product Principles

1. **Page = Composition:** Route files (`page.tsx`) compose shared layouts, headers, and focused feature components rather than growing into multi-thousand-line monoliths.
2. **Earned Familiarity in Operate Surfaces:** Dashboards across all roles share identical navigation, header, KPI card, table, form, and feedback patterns so users move between workflows effortlessly.
3. **Truthful State Over Decoration:** Financial figures, queue counts, and status badges reflect verified repository/API state or clear empty/loading states — never hardcoded placeholders.
4. **Mobile Equal Citizenship:** Every card, table, form input, modal, and operational grid works cleanly at `360px`–`390px` touch widths without horizontal overflow, iOS zoom traps, or clipped controls.

## Accessibility & Inclusion

- Target **WCAG 2.1 Level AA** compliance across all surfaces: text contrast `≥ 4.5:1` for normal copy (`≥ 3.0:1` for large text), keyboard-accessible interactive controls with visible `:focus-visible` indicators, proper heading hierarchy (one `<h1>` per page), semantic `<button>`/`<a>` elements, `≥ 44×44px` touch targets on mobile, and `≥ 16px` input font size on mobile viewports.
- Respect `prefers-reduced-motion` without destroying essential state feedback.
