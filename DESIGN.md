---
name: SERVIO
description: Trusted, human-centered hybrid service and spare-part marketplace system on a crisp white canvas.
colors:
  primary: "#0F4C81"
  primary-dark: "#0B3860"
  primary-light: "#1A64A3"
  secondary: "#E11D48"
  secondary-text: "#BE123C"
  secondary-accent: "#F43F5E"
  sky: "#E0F2FE"
  sky-light: "#F0F9FF"
  ivory: "#FFF8F1"
  surface-white: "#FFFFFF"
  surface-subtle: "#F8FAFC"
  surface-soft: "#F1F5F9"
  text-primary: "#172033"
  text-secondary: "#475569"
  text-muted: "#64748B"
  text-disabled: "#94A3B8"
  border-default: "#E2E8F0"
  border-strong: "#CBD5E1"
  success: "#047857"
  success-subtle: "#ECFDF5"
  warning: "#B45309"
  warning-subtle: "#FFFBEB"
  error: "#DC2626"
  error-text: "#B91C1C"
  error-subtle: "#FEF2F2"
  info: "#6D28D9"
  info-subtle: "#F5F3FF"
typography:
  display:
    fontFamily: "Sora, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 700
    lineHeight: 1.12
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Sora, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Sora, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.28
    letterSpacing: "-0.015em"
  card-title:
    fontFamily: "Sora, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  caption:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.35
    letterSpacing: "0.01em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface-white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-dark}"
    textColor: "{colors.surface-white}"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.surface-white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  button-outline:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "10px 16px"
    height: "44px"
  input-default:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "10px 14px"
    height: "44px"
  card-default:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.xl}"
    padding: "16px"
  badge-info:
    backgroundColor: "{colors.sky}"
    textColor: "{colors.primary}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    padding: "4px 10px"
  nav-top:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-primary}"
    height: "64px"
---

# Design System: SERVIO

## Overview

**Creative North Star: "The Crisp Service Ledger"**

SERVIO balances human warmth with technical accountability. Public surfaces greet homeowners with approachable clarity (`Deep Blue` anchor, `Coral` action accents, `Soft Sky` guidance surfaces, and `Warm Ivory` hospitality cues) while authenticated dashboards across customer, partner, operations, finance, support, and executive roles behave as a calm, predictable, high-craft workspace.

Every surface sits on a pure white canvas (`#FFFFFF`) separated by crisp `1px` hairline borders and restrained depth rather than heavy glassmorphism or tinted gray backgrounds. Proportions remain balanced on both desktop (`1440px`) and mobile (`360px`–`390px`) viewports so no card balloons excessively and no dashboard table or metric collapses into unreadable micro-text.

**Key Characteristics:**
- Pure white root canvas (`#FFFFFF`) with crisp `1px` structural borders instead of gray page fills.
- Two complementary families: `Sora` strictly for headings and tabular KPIs; `Plus Jakarta Sans` for body copy, buttons, forms, navigation, and tables.
- Moderate, uniform corner geometry (`8px` controls, `12px` cards, `16px` modals/banners) across every role.
- WCAG AA accessible foreground contrast across all text, muted metadata, and semantic status pills.

## Colors

The palette pairs authoritative Deep Blue with energetic Coral on high-contrast neutral ink, reserving semantic greens, ambers, reds, and violets strictly for domain states.

### Primary
- **Deep Ocean Blue** (`#0F4C81`): Primary CTAs, active navigation states, brand focus rings, and key KPI emphasis (`8.86:1` on white).
- **Deep Navy Hover** (`#0B3860`): Hover and active state for primary buttons and dark header anchors.
- **Cerulean Accent** (`#1A64A3`): Interactive secondary links and hover accents.

### Secondary
- **Accessible Coral CTA** (`#E11D48`): High-contrast secondary buttons and urgent highlights (`4.70:1` with white text).
- **Coral Ink** (`#BE123C`): Inline coral text and badges requiring `>= 4.5:1` contrast (`6.29:1` on white).
- **Brand Coral** (`#F43F5E`): Reserved strictly for decorative highlights, gradient accents, and large graphical markers — never for normal body text or small badge labels.

### Tertiary
- **Soft Sky** (`#E0F2FE`) & **Sky Mist** (`#F0F9FF`): Informational banners, active filter chips, and AI assistant containers paired with `#0F4C81` ink (`7.72:1`).
- **Warm Ivory** (`#FFF8F1`): Selective hospitality or guarantee callout strips on customer surfaces.

### Neutral
- **Midnight Ink** (`#172033`): Primary headings, body emphasis, and table titles (`16.27:1` on white).
- **Slate Charcoal** (`#475569`): Body descriptions and secondary labels on both white (`7.58:1`) and soft neutral tints (`6.92:1` on `#F1F5F9`).
- **Balanced Muted Slate** (`#64748B`): Captions, placeholders, and helper text on `#FFFFFF` (`4.76:1`, passing WCAG AA). Never use `#94A3B8` for readable text (`2.56:1` fails AA).
- **Soft Disabled Slate** (`#94A3B8`): Disabled labels and icons only.
- **Pure White Canvas** (`#FFFFFF`): Required root background for all pages, cards, modals, and drawers.
- **Surface Subtle** (`#F8FAFC`) & **Surface Soft** (`#F1F5F9`): Strictly for table headers, input disabled wells, and nested detail wells — never for root page wrappers.
- **Hairline Border** (`#E2E8F0`) & **Control Border** (`#CBD5E1`): Structural dividers and interactive control outlines.

### Semantic
- **Success Emerald** (`#047857` ink on `#ECFDF5` subtle / `#FFFFFF`, `>= 5.2:1`): Completed orders, verified KYC, and active warranties.
- **Warning Amber** (`#B45309` ink on `#FFFBEB` subtle / `#FFFFFF`, `>= 4.8:1`): Pending reviews, busy status, and expiring items.
- **Error Crimson** (`#DC2626` solid CTA / `#B91C1C` ink on `#FEF2F2`, `>= 4.8:1`): Validation errors, rejections, and destructive actions.
- **Insight Violet** (`#6D28D9` ink on `#F5F3FF` subtle, `6.48:1`): AI insights and analytical annotations.

**The White-Canvas Rule.** All 166 pages use `#FFFFFF` as their root canvas; cards separate from the page through `1px` `#E2E8F0` borders rather than painting entire pages gray.

**The Semantic Discipline Rule.** Never adopt off-palette Tailwind hues (`indigo`, `teal`, `cyan`, `orange`, `pink`) for role dashboards or headings.

## Typography

**Display Font:** `Sora` (self-hosted local `.woff2`, weights `400, 500, 600, 700, 800`, fallback `sans-serif`).
**Body Font:** `Plus Jakarta Sans` (self-hosted local `.woff2`, weights `400, 500, 600, 700`, fallback `sans-serif`).
**Wordmark Font:** `Satisfy` (exclusively for the `"Servio"` brand logotype).

**Character:** Confident geometric headings paired with crisp, legible Indonesian-friendly humanist UI typography (`tabular-nums` on all prices, IDs, and KPI counters).

### Hierarchy
- **Display Hero** (`700`, `28px` mobile -> `clamp(2rem, 4vw, 2.75rem)` desktop, `1.12`): Landing hero `<h1>` only.
- **Headline / Page Title `<h1>`** (`700`, `22px` mobile -> `26px–28px` desktop, `1.20`): Exactly one `<h1>` per page via `<PageHeader />` or standardized header block (`text-wrap: balance`).
- **Title / Section `<h2>`** (`600`, `18px` mobile -> `20px` desktop, `1.28`): Major page sections.
- **Card Title `<h3>`** (`600`, `15px` mobile -> `16px` desktop, `1.35`): Card headers and catalog item titles (never `<h2>` inside repeating catalog cards).
- **Body** (`400`, `14px` dashboard / `15px` public, `1.55`, measure `65–75ch`): Prose, descriptions, and table cells (`text-wrap: pretty`).
- **Input Control** (`400`, `16px` mobile -> `14px` desktop, `1.45`): Prevents iOS Safari auto-zoom while staying crisp on desktop.
- **Label & Button** (`600`, `13px–14px` buttons, `12px–13px` form labels and table headers, `1.40`): Uses `Plus Jakarta Sans` (`font-sans`), never `Sora` display type.
- **Caption / Badge** (`500–600`, `12px` standard; `11px` absolute minimum only for ultra-compact inline chips): Eliminates `8px`, `8.5px`, `9px`, and `10px` micro-text.

**The No-Micro-Text Rule.** Never ship body copy, metadata, or timeline labels smaller than `12px` (or `11px` on compact status badges), and never use `Sora` (`font-display`) on buttons or form labels.

## Layout

SERVIO uses a `4px` base spacing grid with a `1280px` (`max-w-7xl`) operational content ceiling (and `1600px` outer shell cap for wide navigation).

- **Single Horizontal Padding Owner:** `AppShell` owns page padding (`px-4 py-4` mobile, `px-6 py-5` tablet, `px-8 py-6` desktop). Child dashboard pages never re-apply `max-w-7xl mx-auto px-4 sm:px-6 lg:px-8`.
- **Sticky Stacking Contract:** The global `Navbar` occupies `sticky top-0 z-40 h-16` (`64px`). Any sticky page sub-header below it must use `sticky top-16 z-20` (only when `Navbar` is present) and must never sit inside an `overflow-hidden` ancestor (`overflow-x: clip` instead).
- **Responsive Card & Grid Rhythm:**
  - Mobile (`<640px`): single-column catalog grids (`grid-cols-1`, full container width without `max-w-[340px]`), `grid-cols-2` KPI grids only for compact counters (single-column when showing full Rupiah values), `p-4` card padding, `gap-3`.
  - Tablet (`640px–1023px`): `grid-cols-2`, `p-5` card padding, `gap-4`.
  - Desktop (`>=1024px`): `grid-cols-3` or `grid-cols-4`, `p-5` card padding, `gap-4` to `gap-5`.
- **Responsive Tables:** Every `<table>` must render through the unified `DataTable` or inside an explicit horizontal scroll container (`overflow-x-auto`) with `whitespace-nowrap` headers.

## Elevation & Depth

Surfaces are flat by default and communicate hierarchy through crisp `1px` borders plus three restrained Ocean-tinted shadow levels.

### Shadow Vocabulary
- **Level 0 — Flat Surface** (`box-shadow: none`): Default resting state for cards, KPI tiles, tables, and form containers, paired with `1px solid #E2E8F0`.
- **Level 1 — Interactive Lift** (`box-shadow: 0 2px 8px rgba(15, 76, 129, 0.06)`): Hover elevation for clickable cards and scrolled sticky navbar.
- **Level 2 — Floating Menu** (`box-shadow: 0 8px 24px -4px rgba(15, 76, 129, 0.10)`): Dropdown menus, popovers, and toast notifications.
- **Level 3 — Overlay Sheet** (`box-shadow: 0 20px 48px -12px rgba(15, 76, 129, 0.18)`): Modals and mobile drawers only.

**The Flat-By-Default Rule.** Cards on a pure white page remain unshadowed at rest; drop `glass-card` and `backdrop-blur` from all solid white cards, sidebars, and modal footers (reserve a subtle `2px` backdrop blur strictly for dark modal/drawer scrims).

## Shapes

Corner radii follow Tailwind v4's natural, un-inflated scale so controls look sharp and cards stay balanced across desktop and mobile:

- **Controls (`8px`, `rounded-lg`):** Buttons, inputs, selects, textareas, and compact inner tabs.
- **Cards (`12px`, `rounded-xl`):** Standard cards, KPI cards, table containers, dropdown menus, and media thumbnails.
- **Elevated Sheets (`16px`, `rounded-2xl`):** Modals, drawers (`rounded-t-2xl` bottom sheet), empty-state panels, and landing hero containers. Never use `rounded-3xl` (`24px+` / previously `32px`) inside dashboards.
- **Pills (`9999px`, `rounded-full`):** Status badges, filter chips, avatars, and search pill bars.

## Components

### Buttons
- **Shape:** Standard gently curved corners (`8px` radius, `rounded-lg`), `Plus Jakarta Sans` `600` weight, minimum `44px` height on mobile touch controls (`min-h-[44px]`).
- **Primary:** Deep Blue `#0F4C81` fill with `#FFFFFF` label, `10px 16px` padding; darkens to `#0B3860` on hover and shows a `2px` `#0F4C81` `:focus-visible` outline with `2px` offset.
- **Secondary / Danger / Outline / Soft / Ghost:** Coral `#E11D48` secondary, Crimson `#DC2626` danger, `#FFFFFF` + `#CBD5E1` border outline, `#E0F2FE` + `#0F4C81` soft, and subtle slate hover ghost.

### Chips & Badges
- **Style:** Pill (`9999px`) with `1px` tonal border and `12px` text (`Plus Jakarta Sans` `600`).
- **Semantic Consistency:** `primary` (`#E0F2FE`/`#0F4C81`), `secondary` (`#FFF1F2`/`#BE123C`), `success` (`#ECFDF5`/`#047857`), `warning` (`#FFFBEB`/`#B45309`), `error` (`#FEF2F2`/`#B91C1C`), `info` (`#F5F3FF`/`#6D28D9`), `neutral` (`#F1F5F9`/`#475569`). Removable chips never nest clickable elements inside `<button>`.

### Cards & KPI Tiles
- **Corner Style:** Consistent `12px` (`rounded-xl`) across all roles.
- **Background & Border:** `#FFFFFF` fill with `1px solid #E2E8F0` (shifts to `#CBD5E1` + Level 1 shadow only when `interactive`).
- **Internal Padding:** `16px` mobile (`p-4`), `20px` desktop (`sm:p-5`).

### Inputs & Form Controls
- **Style:** `#FFFFFF` background, `1px solid #CBD5E1` border, `8px` (`rounded-lg`) corners, `min-h-[44px]`.
- **Typography:** `16px` (`text-base`) on `<640px` to prevent iOS zoom, `14px` (`sm:text-sm`) on desktop.
- **Focus / Error / Disabled:** `#0F4C81` border + `2px` ring on focus; `#DC2626` border + `#B91C1C` helper text on error; `#F1F5F9` background + `#64748B` text when disabled. Radio and checkbox controls always display a `peer-focus-visible` ring.

### Navigation (`Navbar`, `RoleSidebar`, `BottomNav`, `PageHeader`)
- **Top Navbar:** `64px` height, solid `#FFFFFF` (or `#FFFFFF` 96% opaque without stacked blur classes), uniform `24px` (`text-2xl`) `Satisfy` wordmark across all surfaces, single active indicator (no double dot + underline), valid non-404 links only.
- **Sidebar & BottomNav:** Desktop sticky `100dvh` sidebar with accessible Phosphor collapse button (`aria-expanded`), `44×44px` mobile close/logout targets, and `env(safe-area-inset-bottom)` (`pb-safe`) on mobile `BottomNav` and `Drawer`.
- **PageHeader:** Standard header component used across every operational and customer workspace page, with wrapping action buttons (`flex-wrap`) on mobile.

### Tables (`DataTable`)
- **Unified Primitive:** One canonical `DataTable` supporting both client-side search/sort/pagination and server pagination, explicit loading/empty/error states, `#FFFFFF` container with `12px` (`rounded-xl`) corners, `12px` header labels, `13px–14px` cell text, and `44px` mobile pagination buttons.

## Do's and Don'ts

### Do:
- **Do** keep `#FFFFFF` as the root background on every page and separate cards with `1px` `#E2E8F0` borders.
- **Do** enforce `text-base sm:text-sm` (`16px` -> `14px`) on every `<input>`, `<select>`, and `<textarea>`, and `44×44px` minimum tap targets on mobile.
- **Do** use `<PageHeader />`, unified `DataTable`, unified `KpiCard`, `StatusBadge`, and Phosphor Icons consistently across every role.
- **Do** verify color contrast `>= 4.5:1` (`#475569` secondary, `#64748B` muted on white, `-700` semantic text shades).

### Don't:
- **Don't** redefine `--radius-lg/xl/2xl/3xl` above Tailwind's natural scale or apply `rounded-3xl` to dashboard cards.
- **Don't** stack `glass-card`, `glass-panel`, or `backdrop-blur-*` on opaque white cards, sidebars, or modal footers.
- **Don't** ship micro-text (`<11px`), `font-display` on buttons/labels, hardcoded KPI metrics, `div/span onClick`, nested interactive controls, or unprefixed multi-column grids (`grid-cols-2..6`) without mobile breakpoints.
- **Don't** leak off-palette hues (`teal`, `indigo`, non-semantic `purple`), decorative em dashes (`—`), or development quick-login panels into production UI.
