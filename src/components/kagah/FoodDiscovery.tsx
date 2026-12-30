import { todayHours } from "@/services/opening-hours";
import { useEffect, useRef, useState } from "react";
import { Navigation, Star, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { locate, nearbyFood } from "@/lib/api/travel.functions";
import { requestApproximateLocation } from "@/lib/device-location";
import { FOOD_CATEGORIES, type FoodCategory, type FoodPlace, type FoodResults } from "@/services/food-types";
import { distanceKm } from "@/services/attraction-reference";
import { foodReferences } from "@/services/food-reference";
import { mapsSearch } from "@/services/maps-links";
import type { GeoLocation } from "@/services/types";
import { SourceBadge } from "./SourceBadge";
import { PlacePhoto } from "./PlacePhoto";

function regionalDishes(location: GeoLocation) {
  const text = (location.label + " " + location.region).toLowerCase();
  if (/shrewsbury|shropshire/.test(text)) return ["Shrewsbury biscuits", "Traditional pub pies", "Fish & chips"];
  if (/scotland|edinburgh|glasgow/.test(text)) return ["Haggis, neeps & tatties", "Cullen skink", "Scottish shortbread"];
  if (/wales|cardiff|swansea/.test(text)) return ["Welsh cakes", "Cawl", "Welsh rarebit"];
  if (/northern ireland|belfast/.test(text)) return ["Ulster fry", "Soda bread", "Fifteens"];
  return ["Fish & chips", "Sunday roast", "Afternoon tea"];
}
function FoodCard({ place, location }: { place: FoodPlace; location: GeoLocation }) {
  const label = place.name + ", " + (place.address || (location.label === "Near your location" ? `${place.lat ?? location.lat},${place.lng ?? location.lng}` : location.label));
  const map = mapsSearch(place.lat !== undefined && place.lng !== undefined ? `${place.name}, ${place.lat},${place.lng}` : label);
  const miles = place.lat !== undefined && place.lng !== undefined ? distanceKm(location.lat, location.lng, place.lat, place.lng) / 1.609344 : null;
  return <article className="rounded-xl border border-border bg-card p-4 shadow-card">
    <PlacePhoto id={place.id} name={place.name} lat={place.lat} lng={place.lng} dishWiki={place.dishWiki} mapsUrl={map} />
    <div className="flex flex-wrap items-center gap-2"><SourceBadge source={place.source} />{place.provider === "fsa" && <span className="text-xs text-muted-foreground">FSA register</span>}<span className="text-xs text-accent">{place.cuisine}</span>{place.cuisineSourceUrl && <a className="text-xs underline" href={place.cuisineSourceUrl} target="_blank" rel="noreferrer">Cuisine source</a>}</div>
    <h3 className="mt-2 text-xl font-bold">{place.name}</h3>
    <p className="mt-1 text-xs text-muted-foreground">{place.address || "Near " + location.label}</p>
    {miles !== null ? <p className="mt-2 text-sm font-medium">{miles < 0.1 ? "Less than 0.1" : miles.toFixed(1)} miles away · straight-line</p> : <p className="mt-2 text-xs text-muted-foreground">City reference · distance not verified</p>}
    <p className="mt-2 text-sm">Timing (today): {todayHours(place.openingHours)}</p>{place.openingHours && <p className="text-xs text-muted-foreground">Published schedule; holiday exceptions may apply.</p>}
    {place.dish && <p className="mt-3 text-sm"><span className="font-semibold">Try:</span> {place.dish}</p>}
    {place.review ? <p className="mt-2 text-sm"><span className="font-semibold text-accent">★ {place.review.stars.toFixed(1)}/5</span> · {place.review.count.toLocaleString("en-GB")} reviews <a className="text-xs underline text-muted-foreground" href={place.review.url} target="_blank" rel="noreferrer">Google rating reported by a third party, {place.review.asOf}</a></p> : <p className="mt-2 text-xs text-muted-foreground">Check current Google rating below</p>}
    <p className="mt-2 text-sm">{place.priceGBP !== undefined ? <><strong>£{place.priceGBP.toFixed(2)}</strong> · {place.priceNote} <span className="text-xs text-muted-foreground">(verify before visiting)</span></> : "Menu price not verified"}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      <Button asChild size="sm"><a href={map} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" /> Directions</a></Button>
      <Button asChild size="sm" variant="outline"><a href={map} target="_blank" rel="noreferrer"><Star className="h-4 w-4" /> Google reviews & photos</a></Button>
    </div>
    <a href={place.menuUrl || place.sourceUrl} className="mt-3 inline-block text-sm text-accent underline" target="_blank" rel="noreferrer">{place.source === "reference" ? "Menu / venue source" : place.provider === "fsa" ? "Food Standards Agency listing" : "OpenStreetMap listing"}</a>
  </article>;
}
export function FoodDiscovery({ initialQuery, initialLocation, initialCategory = "all" }: { initialQuery?: string | undefined; initialLocation?: GeoLocation | undefined; initialCategory?: FoodCategory | undefined }) {
  const [query, setQuery] = useState(initialQuery ?? initialLocation?.query ?? "");
  const [location, setLocation] = useState<GeoLocation | null>(initialLocation ?? null);
  const [category, setCategory] = useState<FoodCategory>(initialCategory);
  const [items,setItems] = useState<FoodPlace[]>([]);
  const [busy,setBusy] = useState(false);
  const [result, setResult] = useState<FoodResults | null>(null);
  const [radiusMiles, setRadiusMiles] = useState(5);
  const radiusOptions = [1, 3, 5, 10, 20];
  const [error,setError] = useState("");
  const request = useRef(0);
  const load = async (place: GeoLocation, cat: FoodCategory, id: number, miles = radiusMiles) => {
    setLocation(place); setItems(foodReferences(place.lat,place.lng,cat,miles * 1.609344)); setResult(null);
    try {
      const result = await nearbyFood({ data: { lat: place.lat, lng: place.lng, category: cat, radiusMiles: miles } });
      if (id === request.current) { setItems(result.data); setResult(result); }
    } catch { if(id === request.current) setResult({ data: [], liveAvailable: false, provider: "none", limited: true, radiusMiles: miles }); }
    finally { if (id === request.current) setBusy(false); }
  };
  const search = async (device = false) => {
    if ((!device && query.trim().length<2) || busy) return;
    const id = ++request.current;
    setBusy(true); setError(""); setItems([]); setLocation(null); setResult(null);
    try {
      const place = device ? { query: "", label: "Near your location", region: "", ...await requestApproximateLocation() } : (await locate({ data:{query:query.trim()} })).data;
      if(id !== request.current) return;
      if(!place) {setError("Location not found. Try a UK town, city or postcode."); return;}
      if(device) setQuery("");
      await load(place,category,id);
    } catch(e) { if(id === request.current) setError(e instanceof Error ? e.message : "Food search failed."); }
    finally { if(id === request.current) setBusy(false); }
  };
  useEffect(() => {
    if (initialLocation) { setBusy(true); void load(initialLocation,initialCategory,++request.current); }
    else if(initialQuery && initialQuery.trim().length>=2) { void search(); }
    return ()=>{request.current++;};
    // Load the location handed over when switching from attractions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const changeCategory = (next:FoodCategory) => {
    setCategory(next);
    if(location){setBusy(true);setError("");void load(location,next,++request.current);}
  };
  const changeRadius = (next: number) => {
    setRadiusMiles(next);
    if (location) { setBusy(true); setError(""); void load(location, category, ++request.current, next); }
  };
  const retry = () => { if (location) { setBusy(true); setError(""); void load(location, category, ++request.current); } };
  const active = FOOD_CATEGORIES.find(c=>c.id===category)!;
  return <section className="mt-7">
    <div className="rounded-2xl border border-border bg-aurora-card p-5 sm:p-7">
      <div className="flex items-center gap-3"><UtensilsCrossed className="text-accent" /><h2 className="text-3xl font-bold">Food & desserts</h2></div>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Find Indian restaurants, local cuisine, world food, gelato, waffles and dessert spots. Check menu prices and current Google reviews before you visit.</p>
      <form className="mt-5 flex max-w-xl flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void search();}}>
        <Input className="min-w-48 flex-1" aria-label="Food destination or postcode" placeholder="e.g. Shrewsbury or SW1A 1AA" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)} />
        <Button type="submit" disabled={busy || query.trim().length<2}>{busy?"Searching…":"Find food"}</Button>
      </form>
      <Button className="mt-3" type="button" variant="outline" disabled={busy} onClick={()=>void search(true)}>Use my location</Button>
      <p className="mt-2 text-xs text-muted-foreground">Location is optional. Approximate coordinates are sent to Kagah, OpenStreetMap and, when needed, the Food Standards Agency for discovery.</p>
    </div>
    <div className="mt-4 flex flex-wrap items-center gap-3"><label htmlFor="food-radius" className="text-sm">Search within</label><select id="food-radius" value={radiusMiles} disabled={busy} onChange={e=>changeRadius(Number(e.target.value))} className="rounded-md border border-border bg-card p-2 text-sm">{radiusOptions.map(r=><option key={r} value={r}>{r} {r===1?"mile":"miles"}</option>)}</select><span className="text-sm text-muted-foreground">Nearest live venues first</span></div>
    <div className="mt-5 flex flex-wrap gap-2" aria-label="Food categories">{FOOD_CATEGORIES.map(c=><button type="button" key={c.id} disabled={busy} aria-pressed={category===c.id}
      onClick={()=>changeCategory(c.id)} className={`rounded-full border px-4 py-2 text-sm ${category===c.id?"bg-primary text-primary-foreground":"bg-card"} disabled:opacity-60`}>{c.label}</button>)}</div>
    {error && <p role="alert" className="mt-4 text-destructive">{error}</p>}
    {location && <>
      <div className="mt-6 rounded-xl border border-border bg-card p-4">
        <h3 className="font-bold">Traditional flavours to look for · {location.label}</h3>
        <div className="mt-2 flex flex-wrap gap-2">{regionalDishes(location).map(dish=><a key={dish} className="rounded-full border border-border px-3 py-2 text-sm hover:text-accent" href={mapsSearch(dish+", "+location.label)} target="_blank" rel="noreferrer">{dish} ↗</a>)}</div>
        <p className="mt-2 text-xs text-muted-foreground">Regional food ideas, not a claim that every restaurant serves these dishes.</p>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{busy?"Searching nearby venues…":`${items.length} places returned · ${result?.cached ? "Recent cached map matches and references" : result?.provider === "fsa" ? "Food Standards Agency register" : result?.provider === "osm" ? "OpenStreetMap" : "Reference listings (where available)"}`}</p>
        <Button asChild variant="outline"><a href={mapsSearch(active.query+" near "+(location.query || (location.label === "Near your location" ? `${location.lat},${location.lng}` : location.label)))} target="_blank" rel="noreferrer">Browse Google Maps reviews ↗</a></Button></div>
      {!busy && result?.provider === "fsa" && <p className="mt-2 text-sm text-muted-foreground">Map listings were unavailable or empty. Showing nearby registered restaurants, cafés and canteens, where available. Cuisine, public access and opening hours are not verified by this register; separately verified cuisine is source-linked.</p>}
      {!busy && result?.liveAvailable === false && <p role="alert" className="mt-2 text-sm text-muted-foreground">Live food listings are temporarily unavailable. Any reference venues shown are not a complete search.</p>}
      {!busy && result?.limited && result.liveAvailable && result.provider !== "fsa" && <p className="mt-2 text-sm text-muted-foreground">Search coverage was incomplete because a provider failed.</p>}
      {!busy && !items.length && <p className="mt-3 text-sm text-muted-foreground">{result?.liveAvailable && !result.limited ? "No matching venues were returned within the selected radius." : "No venues could be retrieved; this does not mean there are no restaurants nearby."} {category !== "all" ? "Try All food for a broader search." : ""}</p>}
      {!busy && (!items.length || result?.liveAvailable === false) && <div className="mt-3 flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={retry}>Retry search</Button>{radiusMiles < 20 && <Button type="button" variant="outline" onClick={()=>changeRadius(radiusOptions.find(r=>r>radiusMiles)!)}>Search wider</Button>}{category !== "all" && <Button type="button" variant="outline" onClick={()=>changeCategory("all")}>Show all food</Button>}</div>}
      <p className="mt-2 text-xs text-muted-foreground">Selected reference venues show dated, third-party-reported Google ratings; live Google ratings are not imported. Check current stars and review counts on Google Maps. Prices shown are individual menu examples, not total meal costs.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{items.map(place=><FoodCard key={place.id} place={place} location={location}/>)}</div>
    </>}
    <p className="mt-6 text-xs text-muted-foreground">© OpenStreetMap contributors. Contains public Food Standards Agency data under the <a className="underline" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noreferrer">Open Government Licence</a>. Source-linked reference menus can change. No Google Places API or paid services connected.</p>
  </section>;
}
