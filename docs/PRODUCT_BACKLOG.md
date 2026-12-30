# Kagah product backlog
Updated: 30 December 2026. Source: end-to-end functional audit of the development branch.

Status: **To do** → **In progress** → **Implemented / QA pending** → **Verified (development)** → **Published / verified**. Blocked means an external dependency prevents completion. Do not mark a task published until the deployed site is tested.

## Phase 1 — Stabilisation
| ID | Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- | --- |
| KG-01 | P0 | Cuisine-filter reliability | Verified (development) | Stockport Indian filter retains verified matches during map outage; unknown cuisine never guessed; clear partial/outage labels; regression tests. |
| KG-02 | P0 | Assistant postcode handoff | Verified (development) | Original postcode survives assistant → Explore; Indian food request retains cuisine where supported; regression test. |
| KG-03 | P1 | Accommodation and shopping retrieval | Implemented / live QA pending | Verified source results or honest degraded state; retry, radius and marketplace coverage; no invented venues. |
| KG-04 | P1 | TypeScript diagnostics | Verified (development) | `tsc --noEmit` passes; tests and build pass. |
| KG-05 | P1 | Image reliability | Implemented / QA pending | Visible cards settle to photo or unavailable with retry; lazy offscreen cards not labelled as actively loading. Only licensed verified images. |
| KG-06 | P1 | Date and guest validation | Implemented / browser QA pending | Reversed/impossible dates or invalid guest counts block provider link; valid date/range passes. |

## Subsequent phases
| ID | Priority | Item | Status |
| --- | --- | --- | --- |
| KG-07 | P1 | Connect planner to live discovery and transport budget | To do |
| KG-08 | P2 | Map category coverage and tile resilience | To do |
| KG-09 | P2 | Live events and transport integrations | To do |
| KG-10 | P2 | Analytics, error monitoring, cache and API protection | To do |
| KG-11 | P2 | Accessibility, load and automated end-to-end tests | To do |
| KG-12 | P3 | Agentic AI, contextual memory, guardrails and evaluations | To do |

## Audit baseline
50 automated tests passed across 9 suites; production build passed; 63 TypeScript diagnostics. Stockport all-food returned 60 places including Royal Nawaab Pyramid; Indian filter returned 0 during upstream 429/503. Assistant passed a display label rather than the raw postcode. Accommodation and shopping providers unavailable during test. Public deployment and load capacity unverified.

## Change log
- 30 Dec 2026: audit backlog created; Phase 1 started. Development branch only; no paid API or unrelated photos.

- Phase 1 implementation: 57 passing automated tests (10 suites), clean TypeScript check, successful production build. Browser: assistant → Explore preserves SK4 2JU and Indian filter; Royal Nawaab Pyramid appears. Official venue cuisine source and geographically matched reference fallback; cache reuses recent verified OSM cuisine tags. Provider-specific listings still depend on availability. KG-03 adds radius, retry after empty, marketplace coverage, deduplication and cache; cold-cache failures remain possible. KG-05 distinguishes delayed offscreen image retrieval from loading; full photo coverage remains unverified. KG-06 rejects invalid calendar dates, reversed dates and out-of-range guests; automated validation passed. Deployment not published/verified.
