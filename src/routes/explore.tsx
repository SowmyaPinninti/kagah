import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Navigation } from "lucide-react";
import { TripDiscovery } from "@/components/kagah/TripDiscovery";
import { FoodDiscovery } from "@/components/kagah/FoodDiscovery";
import { PlacePhoto } from "@/components/kagah/PlacePhoto";
import { mapsDirections, mapsSearch } from "@/services/maps-links";
import { z } from "zod";
import { CATEGORIES } from "@/components/kagah/categories";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { locate, nearbyAttractions } from "@/lib/api/travel.functions";
import { referenceAttractions } from "@/services/attraction-reference";
import { requestApproximateLocation } from "@/lib/device-location";
import type { Attraction, GeoLocation, Sourced, DataSource } from "@/services/types";

const Cat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife"]);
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
  const [query, setQuery] = useState(q ?? "");
  const [found, setFound] = useState<Sourced<GeoLocation | null> | null>(null);
  const [items, setItems] = useState<Attraction[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [provider, setProvider] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAttractions = async (location: GeoLocation) => {
    setError(""); setBusy(true);
    try {
      const result = await nearbyAttractions({ data: { lat: location.lat, lng: location.lng, categories: [] } });
      setItems(result.data); setSource(result.source); setProvider(result.provider);
    } catch {
      const fallback = referenceAttractions(location.lat, location.lng);
      if (fallback) { setItems(fallback.data); setSource(fallback.source); setProvider(fallback.provider); }
      else { setItems([]); setProvider(""); setError("Attractions are temporarily unavailable for this location. Try again."); }
    } finally { setBusy(false); }
  };

  const search = async (useDevice = false) => {
    if (busy || (!useDevice && query.trim().length < 2)) return;
    setBusy(true); setError(""); setItems([]); setProvider(""); setFound(null);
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
      await loadAttractions(location.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  };

  const visibleItems = category ? items.filter((a) => a.category === category) : items;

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
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/explore" search={{}} className={`rounded-full border px-4 py-2 text-sm ${!category ? "bg-primary text-primary-foreground" : "bg-card"}`}>All</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.id} to="/explore" search={{ category: c.id }} className={`rounded-full border px-4 py-2 text-sm ${category === c.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>{c.emoji} {c.label}</Link>
        ))}
      </div>
      {found?.data && <p role="status" className="mt-4 flex flex-wrap items-center gap-2 text-sm"><SourceBadge source={found.source} /> {found.data.label} · {found.provider}</p>}
      {provider && <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><SourceBadge source={source} /> {visibleItems.length} places · {provider}</div>}
      {source === "reference" && provider && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"><p role="status" className="text-sm text-muted-foreground">Live results unavailable. Showing a small set of source-linked reference landmarks, not a complete live listing.</p><Button type="button" variant="outline" disabled={busy} onClick={() => { if (found?.data) void loadAttractions(found.data); }}>Try live again</Button></div>}
      {busy && found?.data && <p role="status" className="mt-4 text-sm text-muted-foreground">Looking up nearby attractions…</p>}
      {error && <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/40 p-3"><p role="alert" className="text-sm text-destructive">{error}</p>{found?.data && <Button type="button" variant="outline" disabled={busy} onClick={() => { if (found.data) void loadAttractions(found.data); }}>Retry attractions</Button>}{found?.data && <a className="text-sm underline" href={`https://www.openstreetmap.org/#map=13/${found.data.lat}/${found.data.lng}`} target="_blank" rel="noreferrer">Browse the area on OpenStreetMap</a>}</div>}
      {!error && provider && visibleItems.length === 0 && <p className="mt-5 text-sm text-muted-foreground">No matching places returned within 5 km. Try another category or destination.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleItems.map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <PlacePhoto id={a.id} name={a.name} lat={a.lat} lng={a.lng} mapsUrl={mapsSearch(a.name + ", " + (found?.data?.label || a.city))} />
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{a.category} · {a.city}</div>
            <h3 className="mt-1 text-xl font-bold">{a.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{a.blurb}</p>
            {a.detailsUrl && <a className="mt-3 inline-block text-sm underline" href={a.detailsUrl} target="_blank" rel="noreferrer">View place source</a>}
            <div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm"><a href={mapsDirections(`${a.lat},${a.lng}`)} target="_blank" rel="noreferrer"><Navigation className="h-4 w-4" /> Directions</a></Button><Button asChild size="sm" variant="outline"><a href={mapsSearch(a.name + ", " + (found?.data?.label || a.city))} target="_blank" rel="noreferrer">Google Maps</a></Button></div>
            <div className="mt-4 flex justify-between text-sm">
              <span>{a.priceGBP === undefined ? "Admission price not available" : a.priceGBP === 0 ? "Free" : `£${a.priceGBP}`}</span>
              <span>{a.rating === undefined ? "No rating data" : `★ ${a.rating}`}</span>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">Place-name search: <a className="underline" href="https://open-meteo.com/">Open-Meteo</a> / <a className="underline" href="https://www.geonames.org/">GeoNames</a>. © OpenStreetMap contributors · Wikipedia landmark data: <a className="underline" href="https://en.wikipedia.org/">Wikipedia</a> · Results are limited to named mapped places within 5 km; coverage and results may be incomplete. OpenStreetMap data is community-maintained. Opening hours, admission prices and ratings are not verified here.</p>
    </div>
  );
}
