# Kagah product backlog
Updated: 30 December 2026. Source: end-to-end functional audit of the development branch.

Status: **To do** → **In progress** → **Implemented / QA pending** → **Verified (development)** → **Published / verified**. Blocked means an external dependency prevents completion. Do not mark a task published until the deployed site is tested.

## Phase 1 — Stabilisation
| ID | Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- | --- |
| KG-01 | P0 | Cuisine-filter reliability | Verified (development) | Stockport Indian filter retains verified matches during map outage; unknown cuisine never guessed; clear partial/outage labels; regression tests. |
| KG-02 | P0 | Assistant postcode handoff | Verified (development) | Original postcode survives assistant → Explore; Indian food request retains cuisine where supported; regression test. |
| KG-03 | P1 | Accommodation and shopping retrieval | Accommodation fallback verified; shopping blocked (upstream) | Verified source results or honest degraded state; retry, radius and marketplace coverage; no invented venues. |
| KG-04 | P1 | TypeScript diagnostics | Verified (development) | `tsc --noEmit` passes; tests and build pass. |
| KG-05 | P1 | Image reliability | Verified (development) | Visible cards settle to photo or unavailable with retry; lazy offscreen cards not labelled as actively loading. Only licensed verified images. |
| KG-06 | P1 | Date and guest validation | Verified (development) | Reversed/impossible dates or invalid guest counts block provider link; valid date/range passes. |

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

- Phase 1 QA: 61 tests passed (11 suites), TypeScript clean, production build passed. KG-05: visible-photo lookup has a 35-second UI timeout with retry, ignores late responses, lazy loading and broken-image states tested. Live Royal Nawaab archival building photo verified from Wikimedia (HTTP 200 image/jpeg, labelled archival exterior, CC BY 2.0). Full image coverage is not guaranteed. KG-06: real local browser confirmed invalid guest count and reversed dates block the booking link, while valid dates produce correct provider parameters; no page errors. KG-03: live York accommodation and Stockport shopping searches both returned HTTP 503 from primary Overpass and 429 from alternate, zero results. Component tests verify source links, radius changes and truthful outage state. Keep live listing validation blocked until providers respond or a compliant independent source is integrated. No paid APIs; no public deployment verified.

## Accommodation workstream (prioritised)
| ID | Priority | Item | Status | Acceptance criteria |
| --- | --- | --- | --- | --- |
| ACC-01 | P0 | Independent accommodation source | Verified (development) | Real registered hotel/guest-house records, geographic radius and attribution; honest outage handling; no invented rooms. |
| ACC-02 | P0 | Duration-aware provider handoff | Verified (external search handoff only) | Daily/weekly/monthly preference, validated dates/guests, provider-specific links incl. SpareRoom and OpenRent; no weekly-price-as-tenancy inference. |
| ACC-03 | P1 | Accommodation categories and UI | Verified (development; coverage conditional) | Dedicated stays layout; only evidence-backed mapped categories; dormitory/short-let provider search; inns, restaurants and pubs require accommodation evidence. |
| ACC-04 | P1 | Source-linked venue cards and amenities | Verified (development; targeted coverage) | Verified photos, distances, source labels, confirmed amenities, provider comparison. Unknowns explicitly labelled. |
| ACC-04A | P1 | Licensed property photographs and local fallback | Verified (development; 4 properties) | Wikimedia identity, licence and author checked; local resized assets with original-source attribution; no generic room photos. |
| ACC-04B | P1 | Verified amenities and category filters | Verified (development; 5 properties) | Property/tourism source links, positive-only amenity/category filtering; unknowns excluded. |
| ACC-07 | P1 | Expand photo and amenity reference coverage across UK | To do | Expand source-checked coverage across regions and categories; measure photo success and source freshness; retain honest missing states. |
| ACC-08 | P1 | Public deployment and accommodation smoke QA | Pending public verification | Confirm Lovable sync and publication, validate Stockport, York, Manchester and rural postcode search, asset loads, filters and provider handoff. |
| ACC-05 | P2 | Authorised live inventory, price and guest rating integration | To do / external access required | No misleading quote, rating or availability; enable price, room and availability filters only with reliable metadata. |
| ACC-06 | P2 | Connect selected stay to planner | To do | User selected stay, verified costs or separate labelled estimate, nearby itinerary integration. |

- Accommodation implementation: 66 tests passed (12 suites), TypeScript clean and production build passed. Live browser at SK4 2JU returned 24 FSA v2 type 7842 registered hotel/B&B/guest-house leads, including Travelodge and Holiday Inn Express Stockport, using free fallback while Overpass was unavailable. York FSA query returned records. The register can include food outlets at hotels; public overnight accommodation must be confirmed directly. Ordinary restaurant/pub records are rejected by mapped lodging classifier without explicit tourism lodging tags. Category filter and weekly provider handoff verified in browser; dormitory category showed no locally verified matches and surfaced Hostelworld. Mobile 390px had no horizontal overflow; no page errors. SpareRoom/Hostelworld searches require users to select exact filters at provider; OpenRent location link has explicit minimum-tenancy warning; no imported short-let listings, live prices, ratings or availability. Accommodation type filters only use explicit map metadata; FSA broad category stays unclassified. KG-03 shopping still blocked; no paid API or deployment to public site. ACC-04 extended photo/amenities coverage QA pending, ACC-05 live data, ACC-06 planner pending.

- ACC-04 follow-up (P1): improve property-specific licensed photographs, source-linked amenities and category coverage; test wrong-venue/unknown-data exclusion, provider outages and category filters before merging. Publication verification remains separate.

- ACC-04 targeted improvement: 73 automated tests passed (13 suites), TypeScript clean, production build passed. Combined OSM and FSA instead of discarding one, deduplicated same-location names, preserved nearest-first radius and paginated after filtering. Five source-checked reference stays cover Stockport hotels, Guy Fawkes Inn (pub/restaurant with overnight rooms) and YHA York/Manchester dormitories; no fabricated inventory. Four property-specific Creative Commons photographs downloaded at verified source URLs and resized into local public assets with author, license, year and source links; external source fallback then standard verified lookup. Reported amenity filter excludes unknown data; source label distinguishes register leads, OSM claims and property/tourism reference records. Initial live local Stockport search returned 24 visible cards, breakfast filter returned Holiday Inn Express, and no dormitory found within default 5 miles (wider radius may include Manchester YHA). Live public deployment unverified. ACC-07 remaining UK-wide photo/amenity/category coverage; ACC-08 public QA; ACC-05 prices/availability and ACC-06 planner remain open. No paid API.

- Final local browser smoke test: SK4 2JU returned 24 visible cards; selecting Breakfast included displayed only Holiday Inn Express Stockport, with its local JPG decoded at 640px width. Mobile 390px viewport fit without horizontal overflow. No browser page errors. Public deployment still pending verification.
