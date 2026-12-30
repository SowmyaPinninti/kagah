# Release acceptance checklist
Status: pending execution in the Lovable preview; do not mark a check passed without observing it.

- [ ] npm test and npm run build pass.
- [ ] Home: search SW1A 1AA and York; invalid postcode gives a useful error.
- [ ] Explore: attractions return live or explicitly labelled fallback; photos and directions work.
- [ ] Food: SK4 2JU (Stockport), a city-centre postcode and a rural postcode; confirm 1/3/5/10/20-mile filters, nearest-first live distances and retained postcode when switching from Attractions.
- [ ] Food: Indian, British, dessert filters, provider links and missing reviews are correctly labelled.
- [ ] Photos: SK4 2JU — Royal Nawaab Pyramid shows a licensed archival building exterior with date and venue-identity link; other venues show only verified photos, labelled dish illustrations, or an explicit unavailable state. Verify retry does not reuse a broken image.
- [ ] Food: simulate both map providers failing; All food uses the FSA register, with unknown cuisine and public-access caveat; simulated total outage shows Retry and Search wider rather than implying no venues exist.
- [ ] Accommodation: dates and guests, booking link; no fabricated rates.
- [ ] Shopping and entertainment: mapped venues, directions, empty/error handling.
- [ ] Events: no key produces explicit disabled state; configured key shows results and source status.
- [ ] Planner: valid dates give an itinerary and budget; invalid dates rejected.
- [ ] Transport: London to York, route duration, fuel and manual total quote comparison.
- [ ] Assistant: rules fallback, missing destination, AI disabled; when authorized, verify AI calls and gateway failure.
- [ ] Mobile and desktop: dark theme contrast, keyboard navigation, no layout overflow.
- [ ] Verify no credentials or raw upstream errors reach browser; check network timeouts.
- [ ] Confirm synced development commit in Lovable; publish passing build and test public URL.
