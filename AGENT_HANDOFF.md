# TF Unions — Master Agent Handoff & Anti-AI Design Spec

## 1. Ecosystem Overview

TF Unions (`tfunions.com`) is a student-led Egyptian non-profit platform built in Astro
(`TF-Infrastructure/05-web-portals/`) + Flutter (`tf_news` / `TF-Union`), deployed on Cloudflare
Pages (`wrangler pages deploy dist --branch=main`) and Vercel.

### Core Portals & Clear Division of Roles

- **`foundation-portal` (`tfunions.com`):** Organization home, `/team` (2025/2026 seasons),
  `/report-2026`, transparency ledger.
- **`news-portal` (`tf-news-portal.pages.dev`) & `tf_news` (`news.tfunions.com`):** Live
  deadlines, 1,500+ university admissions, 40-program prep calendar, and **283 verified annual
  extracurricular activities** (`/activities`, `/ar/activities` — 8,265 static routes, data in
  `src/data/annual-extracurriculars.json` outside `generated/`).
- **`guides-portal` (`guides.tfunions.com`):** **CURRENT PRIORITY.** Hosts all **136 validated
  Egyptian student-voice V8 guides** across 8 pillars.
- **`connect-portal`, `docs-portal`, `verify-portal`, `dashboard-portal`, `03-sso-auth-hub`.**

### Verified Data Assets on Disk

- **136 V8 Guides:**
  `D:\Work\TF-Unions\season 2\tf_master_db\verticals\08_student_voice_final_guides\guides\<pillar>\<slug>_GUIDE.md`
  (136/136 QA-passed, also in `tf_master.sqlite` table `v8_student_voice_guides`).
- **283 Annual Extracurriculars:**
  `D:\Work\TF-Unions\season 2\tf_master_db\verticals\01_extracurricular_activities\annual_extracurriculars.json`.
- **Live Hybrid RAG API:** `POST https://n8n.tfunions.com/tf-rag/api/rag/ask`
  (health: `GET https://n8n.tfunions.com/tf-rag/health`, CORS enabled for
  `https://guides.tfunions.com`).

## 2. Hard Design Direction — "Cairo Editorial Press × Field Manual"

Users flagged v4.0 as looking "AI-made." Strip all generic SaaS/AI aesthetics and follow this
system strictly:

### Palette

- **Light Mode:** Canvas `#F4F1EA`, Surface `#FCFBF8`, Ink `#161513`, Muted `#57534E`,
  Hairline Border `#DED8CC`, Primary Accent `#C2412D` (Terracotta), Secondary Accent `#134E4A`
  (Nile Teal).
- **Dark Mode (`[data-theme="dark"]` + `prefers-color-scheme`):** Canvas `#12110F`, Surface
  `#1C1A17`, Ink `#EFECE6`, Muted `#A8A29E`, Hairline Border `#2C2825`, Primary Accent `#E06D53`,
  Secondary Accent `#4FA39B`.

### Typography

- Display: `Readex Pro` (ExtraBold, tight leading `1.12`).
- Body: `IBM Plex Sans Arabic` (`17px`, `line-height: 1.85`, `max-width: 68ch`).
- Data/Numbers: `IBM Plex Mono` (Western digits `0-9` everywhere).

### Banned AI Patterns (Do NOT Use)

- NO `backdrop-filter: blur` / frosted glass.
- NO `.panel-grad` or gradient borders.
- NO background window photos (`bg-window-*.jpg`).
- NO 4-box animated KPI counter hero.
- NO rounded-2xl SaaS card grids with floating icons.
- NO robot metadata pills (`TIER_A`, `Weight: 43x`) in user-facing UI.
- NO Tailwind CDN in production.

### Required Patterns

- Full-bleed `1px solid` hairline grids directly on the paper canvas.
- Sharp `0px–4px` corners and tactile square checkboxes (`not started`, `in progress`, `done`,
  `skip`).
- Mentor's margin callouts (`3px` terracotta border) for traps/warnings and Nile teal for verified
  official facts.

## 3. Strict Engineering & Content Rules

1. **No Invention:** Never make up prices, dates, links, or guide prose. Mark unverified items
   `TODO`.
2. **Copyright Gate — REVERSED (2026-12-04):** All commercial/publisher Google Drive & Dropbox
   files (Cambridge, Oxford, Collins, Longman, Kaplan, etc.) are now PUBLIC and visible in every
   migrated guide: Tier 2 (primary master drives) and Tier 5 (supplementary delta drives) render
   directly from the V8 source (`tf_master_db/.../08_student_voice_final_guides/guides/`). The
   "محجوب مؤقتاً / withheld" notice is gone from content and UI. No file may be hidden behind a
   review notice again without a new, explicit decision.
3. **Late-2026 Egypt IELTS Facts:** Full paper-based IELTS retired mid-2026; Egypt is
   computer-based (1–5 days) with a Writing on Paper option for Academic/General (`10,200 EGP`
   computer BC/IDP; Writing on Paper `10,200` BC / `11,220` IDP; UKVI `11,500` Cairo / `10,650`
   Alex BC; Life Skills `6,900`; IDP OSR `6,420 / 7,070 / 7,250`; BC OSR shown live in Test Taker
   Portal). Official booking URLs:
   `britishcouncil.org.eg/en/exam/ielts/dates-fees-locations` and
   `ielts.idp.com/egypt/test-dates`.
4. **Progress Logic:** `localStorage` versioned per guide (`tf_guide_v4:<slug>`). Count ONLY
   required steps on the student's chosen path (`From Zero` OR `Fast-Track`) so either path reaches
   100% independently.
5. **Bilingual & Accessibility:** Arabic RTL default (`/`) + English LTR UI routes (`/en/`,
   preserving authentic Egyptian Arabic guide prose with a clear note). Must pass at `360px` width,
   keyboard-only navigation, focus-trapped drawer (`Esc` closes and restores focus), and
   `npm run build` with 0 errors.
6. **Never deploy or push without explicit user approval.**

## 4. Current Work State

The v4.0 visual system has been retired. The replacement lives in
`05-web-portals/guides-portal/src/styles/editorial-press.css` and is applied through
`src/layouts/EditorialLayout.astro`.

Rebuilt so far (visual proof only, no deploy):

- `/` (Arabic RTL) — editorial front page, 6-stage filter strip, numbered pillar index `01–08`.
- `/en/` (English LTR) — same system, LTR.
- `/guide/ielts` — printed-handbook reader with sticky roadmap spine, square step checkboxes,
  focus-trapped drawer, independent path progress, 5-tier resource ledger, live TF Advisor.
- `/en/guide/ielts` — English chrome around the authentic Arabic prose.

Migration status (2026-12-04, updated this session): **complete for the guide surface**. All 136 guides
(`/guide/[slug]`, `/en/guide/[slug]`), all 8 pillar pages (`/pillar/[slug]`, `/en/pillar/[slug]`), and
`/404` now use `EditorialLayout` + `editorial-press.css`. `/guides/[slug]` (legacy 8 workbooks), `/ask`,
`/myths`, `/vault`, `/blind-spots` were re-pointed to `EditorialLayout`. Legacy
`V3Layout.astro`, `GuidesLayout.astro`, `tf-v3.css`, `tf-tokens.css`, `tf-ui.css` are deleted; only
`editorial-press.css` remains in the portal stylesheet set.

This session additionally completed the **English guide reader** (`src/pages/en/guide/[slug].astro`):
it now carries the full reader chrome ported from the AR reader — path tracker + independent progress,
4 section tabs (reader / map / resources · 5 tiers / faqs), sticky spine with checkboxes, focus-trapped
drawer, live TF Advisor — with English interface strings, `?tab=` deep links, and EN-tier resource copy.
The EN reader no longer renders a stripped-down TOC-only page.

Verification status (2026-12-04, updated this session):

- `npm run build` → **315 pages, 0 errors** (final run: **Complete!**).
- Interaction suite A (Puppeteer + installed Chrome, 360 / 390 / 1440): **28/28 checks passed**, incl. all
  Drive/Dropbox links visible (15 on the IELTS resources tab), no copyright gate, no banned AI
  CSS in the editorial system, no applied frosted glass or gradients.
- Interaction suite B (new this session, migrated-route coverage): **30/30 checks passed**, incl. EN home,
  EN guide (progress `0 / 10 required steps completed`, tabs, resources tab switch, drawer open/Esc),
  AR + EN pillar index lists, ISF + study-in-DE resources visible, 404 editorial chrome.
- Interaction suite C (new this session, secondary routes): **6/6 checks passed** — `/ask`, `/myths`,
  `/vault`, `/blind-spots`, `/guides/<legacy>`-style route, `/en/pillar/...` no horizontal overflow at 360.
- Live TF Advisor: `POST https://n8n.tfunions.com/tf-rag/api/rag/ask` → **HTTP 200** with grounded
  answer (verified this session).
- Preview restarted on `http://localhost:4321`; serving the latest build.

## 5. Verification (visual proof)

Last build: `npm run build` → **315 pages, 0 errors** (2026-12-04; final run **Complete!**).

Interaction suite A (Puppeteer + installed Chrome, 360 / 390 / 1440): **28/28 checks passed**, covering:

- no horizontal overflow at 360px on `/`, `/en/`, `/guide/ielts`, `/en/guide/ielts`;
- 6-item nav, 6-stage filter, `/` search with an Arabic keyword;
- checkbox → progress → reload persistence under `tf_guide_v4:ielts`;
- independent From Zero / Fast-Track progress (each reaches 100%);
- drawer focus trap, `Esc` close, focus restored to the step trigger;
- theme persistence, all Drive/Dropbox links visible, no applied `backdrop-filter` or gradients;
- AR ↔ EN guide route.

Preview: `cd 05-web-portals/guides-portal && npm run preview -- --port 4321` →
`http://localhost:4321`.

## 6. Known gaps before scaling

- Migration complete (2026-12-04): every guides-portal route now renders through
  `EditorialLayout` + `editorial-press.css`; legacy `V3Layout`/`GuidesLayout` + `tf-*.css` deleted.
- Front-page search index may still be intentionally small — wire to full guide collection when scaling.
- The Advisor panel calls the live RAG endpoint only; no offline fallback prose was invented.
- No commit, push, or deploy has been made.
