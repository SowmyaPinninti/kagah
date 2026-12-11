import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Navigation } from "lucide-react";
import { TripDiscovery } from "@/components/kagah/TripDiscovery";
import { FoodDiscovery } from "@/components/kagah/FoodDiscovery";
import { PlacePhoto } from "@/components/kagah/PlacePhoto";
import { mapsDirections, mapsSearch } from "@/services/maps-links";
import { z } from "zod";
import { EventDiscovery } from "@/components/kagah/EventDiscovery";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { locate, nearbyAttractions } from "@/lib/api/travel.functions";
import { distanceKm, referenceAttractions } from "@/services/attraction-reference";
import { requestApproximateLocation } from "@/lib/device-location";
import type { Attraction, GeoLocation, Sourced, DataSource } from "@/services/types";

const Cat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife", "markets", "whats-on"]);
const options = [{id:"whats-on",label:"✨ What’s On"},{id:"heritage",label:"🏰 History & Heritage"},{id:"museums",label:"🏛️ Museums & Galleries"},{id:"nature",label:"🌳 Parks & Nature"},{id:"coast",label:"🏖️ Beaches & Coast"},{id:"family",label:"🎡 Family & Fun"},{id:"nightlife",label:"🍸 Nightlife"},{id:"markets",label:"🛍️ Markets"}] as const;
const descriptions = {all:"Discover nearby landmarks, parks, family activities, nightlife and markets.", "whats-on":"Discover seasonal markets, temporary funfairs, pop-up food stalls and special family events.",heritage:"Explore castles, churches, palaces, monuments and historical landmarks.",museums:"Discover museums, art galleries and cultural exhibitions.",nature:"Find public parks, gardens, woodland, lakes and nature reserves.",coast:"Explore beaches, marinas and coastal attractions.",family:"Find theme parks, zoos, aquariums, playgrounds and water parks.",nightlife:"Discover pubs, bars, clubs, restaurant-bars, theatres and cinemas.",markets:"Discover retail markets, local market halls, covered markets, street markets, farmers’ markets and independent stalls."} as const;
const radii = [1,2,5,10,25,50] as const;
type Radius = typeof radii[number];
// Show today's simple weekly schedule in UK time; complex/holiday rules remain unverified.
function todayHours(schedule?: string) {
  if (!schedule) return "Unavailable — check venue website";
  if (schedule === "24/7") return "Listed as 24 hours";
  const days = ["Mo","Tu","We","Th","Fr","Sa","Su"];
  const day = new Intl.DateTimeFormat("en-GB",{weekday:"short",timeZone:"Europe/London"}).format(new Date()).slice(0,2);
  const index=days.indexOf(day);
  const rules=schedule.split(";").map(s=>s.trim());
  const matches:string[]=[];
  for(const rule of rules){
    const m=rule.match(/^([A-Za-z,-]+)\s+(off|closed|\d{2}:\d{2}-\d{2}:\d{2}(?:,\d{2}:\d{2}-\d{2}:\d{2})*)$/);
    if(!m || index<0)return "Check venue — complex schedule";
    const applies=m[1]!.split(",").some(part=>{const [start,end]=part.split("-");const a=days.indexOf(start!),b=end?days.indexOf(end):a;return a>=0&&b>=0&&(a<=b?index>=a&&index<=b:index>=a||index<=b);});
    if(applies)matches.push(m[2]!);
  }
  return matches.length===1 ? (/^(off|closed)$/.test(matches[0]!)?"Listed closed":matches[0]!.replaceAll(",", " · ")) : "Check venue — today's hours not confirmed";
}

export const Route = createFileRoute("/explore")({
  validateSearch: z.object({ category: Cat.optional(), section: z.enum(["food", "attractions", "stays", "shopping", "events"]).optional(), q: z.string().max(100).optional() }),
  head: () => ({ meta: [
    { title: "Explore UK attractions — Kagah" },
    { name: "description", content: "Discover nearby UK attractions using OpenStreetMap data." },
    { property: "og:title", content: "Explore UK attractions — Kagah" },
    { property: "og:description", content: "Discover nearby UK attractions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Explore,
});

function Explore() {
  const { category, section, q } = Route.useSearch();
  const [radius, setRadius] = useState<Radius>(5);
  const [query, setQuery] = useState(q ?? "");
  const [found, setFound] = useState<Sourced<GeoLocation | null> | null>(null);
  const [items, setItems] = useState<Attraction[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [provider, setProvider] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const loadCategory = category === "whats-on" ? undefined : category;

  const loadAttractions = async (location: GeoLocation, miles: Radius = radius) => {
    const id = ++requestId.current;
    if (category === "whats-on") { setItems([]); setProvider(""); setBusy(false); return; }
    setError(""); setBusy(true);
    try {
      const result = await nearbyAttractions({ data: { lat: location.lat, lng: location.lng, categories: [], radiusMiles: miles, ...(loadCategory ? {exploreCategory:loadCategory} : {}) } });
      if(id !== requestId.current) return;
      setItems(result.data); setSource(result.source); setProvider(result.provider);
    } catch {
      if(id !== requestId.current) return;
      const fallback = loadCategory === "markets" ? null : referenceAttractions(location.lat, location.lng, loadCategory ? [loadCategory] : [], miles * 1.609344);
      if (fallback) { setItems(fallback.data); setSource(fallback.source); setProvider(fallback.provider); }
      else { setItems([]); setProvider(""); setError("Attractions are temporarily unavailable for this location. Try again."); }
    } finally { if(id === requestId.current) setBusy(false); }
  };
  useEffect(()=>{if(found?.data){setItems([]);setProvider("");void loadAttractions(found.data);}},[category, radius, found]);

  const search = async (useDevice = false) => {
    if (busy || (!useDevice && query.trim().length < 2)) return;
    ++requestId.current; setBusy(true); setError(""); setItems([]); setProvider(""); setFound(null);
    try {
      const location: Sourced<GeoLocation | null> = useDevice
        ? { source: "live", provider: "Device location (approximate)", data: {
            query: "", label: "Near your location", region: "", ...await requestApproximateLocation(),
          } }
        : await locate({ data: { query: query.trim() } });
      if (!location.data) {
        setError("We couldn't find that location. Try another UK town, city or full postcode.");
        return;
      }
      if (useDevice) setQuery("");
      setFound(location);

    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  };

  const distance = (a: Attraction) => found?.data ? distanceKm(found.data.lat, found.data.lng, a.lat, a.lng) / 1.609344 : 0;
  const visibleItems = items.filter(a => distance(a) <= radius && (!category || (category === "markets" ? a.market : category !== "whats-on" && !a.market && a.category === category))).sort((a,b)=>distance(a)-distance(b));

  const tabs = <div className="mt-4 flex flex-wrap gap-2" aria-label="Explore sections">
    <Link to="/explore" search={{ section: "attractions" }} className={`rounded-full border px-4 py-2 text-sm ${!section || section === "attractions" ? "bg-primary text-primary-foreground" : "bg-card"}`}>Attractions</Link>
    <Link to="/explore" search={{ section: "food" }} className={`rounded-full border px-4 py-2 text-sm ${section === "food" ? "bg-primary text-primary-foreground" : "bg-card"}`}>🍴 Food & desserts</Link>
    {(["stays", "shopping", "events"] as const).map(s => <Link key={s} to="/explore" search={{ section: s, q: found?.data?.label || query || undefined }} className={`rounded-full border px-4 py-2 text-sm ${section === s ? "bg-primary text-primary-foreground" : "bg-card"}`}>{s === "stays" ? "Accommodation" : s === "shopping" ? "Shopping" : "Sports & entertainment"}</Link>)}
  </div>;
  if (section === "stays" || section === "shopping" || section === "events") return <div className="mx-auto max-w-6xl px-4 py-10"><h1 className="text-4xl font-bold">Explore</h1>{tabs}<TripDiscovery key={section + (q ?? "")} kind={section} initialQuery={q ?? query} /></div>;
  if (section === "food") return <div className="mx-auto max-w-6xl px-4 py-10"><h1 className="text-4xl font-bold">Explore</h1>{tabs}<FoodDiscovery key={q ?? "food"} initialQuery={q ?? query} initialLocation={q ? undefined : found?.data ?? undefined} /></div>;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-bold">Explore</h1>
      {tabs}
      <p className="mt-2 text-sm text-muted-foreground">Find real places around a UK town, city or postcode. Attractions are sourced from OpenStreetMap, Wikipedia or labelled reference data.</p>
      <form className="mt-5 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="UK destination or postcode" maxLength={100} placeholder="e.g. Shrewsbury or SW1A 1AA" />
        <Button type="submit" disabled={busy || query.trim().length < 2}>{busy ? "Searching…" : "Search"}</Button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void search(true)}>Use my location</Button><p className="text-xs text-muted-foreground">Only with your permission. Approximate coordinates are sent to Kagah and OpenStreetMap or Wikipedia place-search services to find nearby attractions.</p></div>
      <div className="mt-4 flex flex-wrap items-center gap-3"><label htmlFor="radius" className="text-sm">Search within</label><select id="radius" value={radius} disabled={busy} onChange={e=>{const miles=Number(e.target.value) as Radius; setRadius(miles); }} className="rounded-md border border-border bg-card p-2 text-sm">{radii.map(r=><option key={r} value={r}>{r} {r===1?"mile":"miles"}</option>)}</select><span className="text-sm text-muted-foreground">Nearest first · straight-line distance</span></div>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/explore" search={{}} className={`rounded-full border px-4 py-2 text-sm ${!category ? "bg-primary text-primary-foreground" : "bg-card"}`}>All</Link>
        {options.map((c) => (
          <Link key={c.id} to="/explore" search={{ category: c.id }} className={`rounded-full border px-4 py-2 text-sm ${category === c.id ? "bg-primary text-primary-foreground" : c.id === "whats-on" ? "bg-accent/20 border-accent text-accent" : "bg-card"}`}>{c.label}</Link>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted-foreground">{descriptions[category ?? "all"]}</p>
      {found?.data && <div role="status" className="mt-4 flex flex-wrap items-center gap-2 text-sm"><span className="font-medium">{found.data.label}</span>{provider && <><span>· {visibleItems.length} places within {radius} {radius===1?"mile":"miles"}</span>{source !== "live" && <SourceBadge source={source}/>}</>}</div>}
      {provider.startsWith("Wikipedia") && radius>6.2 && <p className="mt-2 text-xs text-muted-foreground">The map provider is unavailable. The fallback samples several areas across your selected radius; coverage is incomplete. <button className="underline" disabled={busy} onClick={()=>{if(found?.data)void loadAttractions(found.data);}}>Retry full radius</button></p>}
      {source === "reference" && provider && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"><p role="status" className="text-sm text-muted-foreground">Live results unavailable. Showing a small set of source-linked reference places, not a complete live listing.</p><Button type="button" variant="outline" disabled={busy} onClick={() => { if (found?.data) void loadAttractions(found.data); }}>Try live again</Button></div>}
      {busy && found?.data && <p role="status" className="mt-4 text-sm text-muted-foreground">Looking up nearby attractions…</p>}
      {error && <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 p-3"><p role="alert" className="text-sm text-destructive">{error}</p>{found?.data && <Button type="button" variant="outline" disabled={busy} onClick={() => { if (found.data) void loadAttractions(found.data); }}>Retry attractions</Button>}{found?.data && <a className="text-sm underline" href={`https://www.openstreetmap.org/#map=13/${found.data.lat}/${found.data.lng}`} target="_blank" rel="noreferrer">Browse the area on OpenStreetMap</a>}</div>}
      {category === "whats-on" && <section className="mt-6 space-y-4 rounded-xl border border-accent/40 bg-card p-5"><h2 className="text-xl font-bold">✨ What’s On — seasonal and special experiences</h2><p className="text-sm text-muted-foreground">Find temporary funfairs, seasonal markets, food festivals and special family events. Dates, entry and hours must be confirmed with organisers. Events use town-based listings, not the distance filter.</p>{found?.data ? <><EventDiscovery key={found.data.label} city={found.data.label.split(",")[0]!.trim()}/><div className="flex flex-wrap gap-3">{["seasonal markets","funfairs","street food festivals","family events"].map(term=><a key={term} className="text-sm underline" href={"https://www.google.com/search?q="+encodeURIComponent(term+" upcoming "+found.data!.label)} target="_blank" rel="noreferrer">Find {term}</a>)}</div></> : <p>Search for a town or postcode first.</p>}</section>}
      {category !== "whats-on" && !error && provider && visibleItems.length === 0 && <p className="mt-5 text-sm text-muted-foreground">No matching places returned within {radius} miles. Try another category or destination.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <PlacePhoto id={a.id} name={a.name} lat={a.lat} lng={a.lng} mapsUrl={mapsSearch(a.name + ", " + (found?.data?.label || a.city))} hideMapFallback />
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{a.market ? "Market" : options.find(c=>c.id===a.category)?.label ?? a.category} · {a.city}</div>
            <h3 className="mt-1 text-xl font-bold">{a.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{a.blurb}</p>
            <p className="mt-2 text-sm font-medium">{distance(a)<0.1?"Less than 0.1":distance(a).toFixed(1)} miles away · straight-line</p>
            <p className="mt-2 text-sm">Today: {todayHours(a.openingHours)}</p>
            {a.openingHours && <p className="text-xs text-muted-foreground">Listed schedule: {a.openingHours}. Holiday exceptions may apply.</p>}
            {a.website && <a className="mt-2 inline-block text-sm underline" href={a.website} target="_blank" rel="noreferrer">Venue website — check hours and admission</a>}
            {a.detailsUrl && <a className="mt-3 inline-block text-sm underline" href={a.detailsUrl} target="_blank" rel="noreferrer">View place source</a>}
            <div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm"><a href={mapsDirections(`${a.lat},${a.lng}`)} target="_blank" rel="noreferrer"><Navigation className="h-4 w-4" /> Directions</a></Button></div>
            <div className="mt-4 flex justify-between text-sm">
              <span>{a.fee === "no" || a.priceGBP === 0 ? "Entry: Free (listed)" : a.priceGBP !== undefined ? `Entry: £${a.priceGBP}` : a.fee === "yes" ? "Entry fee required — check venue" : "Entry fee information unavailable"}</span>
              <span>{a.rating === undefined ? "No rating data" : `★ ${a.rating}`}</span>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">Place-name search: <a className="underline" href="https://open-meteo.com/">Open-Meteo</a> / <a className="underline" href="https://www.geonames.org/">GeoNames</a>. © OpenStreetMap contributors · Wikipedia landmark data: <a className="underline" href="https://en.wikipedia.org/">Wikipedia</a> · Results are limited to named mapped places within the selected radius (provider coverage and limits apply); coverage and results may be incomplete. OpenStreetMap data is community-maintained. Opening hours, admission prices and ratings are not verified here.</p>
    </div>
  );
}
