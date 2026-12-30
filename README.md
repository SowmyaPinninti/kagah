# Kagah — UK travel discovery & planning

A portfolio MVP for finding places to visit across the UK and planning affordable trips. Built with Lovable, React, TypeScript, TanStack Start and Leaflet.

## Features
- UK town, city and postcode lookup; permission-based approximate location.
- Attraction search with images, map directions and source labels.
- Food discovery: Indian, British, international, dessert, gelato and waffles.
- Accommodation, shopping and entertainment venue discovery; external booking and review links.
- Road routing and editable fuel estimates; compare manually entered provider quotes.
- Itinerary and budget planning with explicitly illustrative assumptions.
- Travel assistant with built-in tools and optional LLM-based tool selection.

## Architecture
Browser → validated TanStack server functions → travel services → external data APIs.
The optional AI gateway selects a restricted tool plan; existing services retrieve data. No arbitrary model-generated code is executed. No secrets in browser code.

| Data | Source / limitations |
|---|---|
| Locations | Postcodes.io, Open-Meteo / GeoNames |
| Places | OpenStreetMap, Wikipedia and labelled reference listings |
| Food discovery | OpenStreetMap; Food Standards Agency register fallback for All food (restaurants/cafés/canteens, no verified cuisine or customer ratings). Public data under the Open Government Licence. |
| Road routes | OSRM / OpenStreetMap; no live traffic |
| Hotels, restaurant reviews, fares | Provider links; live reviews, room rates and fares are not automatically retrieved |
| Events | Optional Ticketmaster feed; event status is not seat inventory |
| Budget | Illustrative assumptions, not actual prices |

## Run locally
Use the Node version supported by the project's Vite build.
```sh
npm install
npm run dev
npm test
npm run build
```

## Optional integrations
Configure these **server-side** in Lovable Secrets; never put secret values in git:
- `TICKETMASTER_API_KEY`: optional event discovery key.
- `LOVABLE_API_KEY`: managed Lovable gateway credential.
- `KAGAH_AI_MODEL`: supported gateway model ID; select after checking pricing.
- `KAGAH_AI_ENABLED`: defaults off; set to true only after checking billing and applying appropriate usage controls. Requests may incur charges. Do not enable on a public unauthenticated deployment without abuse protection and a spending limit.

Without credentials the core discovery features remain usable, and the assistant falls back to rules-based tools.

## Release
Development branch: `kagah-development`. Do not merge to main until accepted. Open the [Lovable project](https://lovable.dev/projects/2ebd92c5-dbf5-4a51-954d-79b1904f384b), confirm branch sync, run the smoke checklist in [RELEASE.md](RELEASE.md), and publish only a passing build. A public URL is not yet verified.

## Portfolio / résumé
**Kagah — UK Travel Discovery & Planning MVP** | Product discovery, UX, API integration, React/TypeScript
- Designed and developed a UK travel discovery MVP integrating location lookup, mapped attractions, food discovery, transport comparison and budget planning.
- Implemented server-side travel tools, transparent source labelling and an optional LLM-based tool router with a rules-based fallback.
- Defined MVP scope, provider limitations, test criteria and release readiness.

Do not claim live deployment, live ticket inventory, or an activated AI model until verified.
