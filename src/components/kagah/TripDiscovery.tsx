import { accommodationProviders, stayCategories, stayDuration, STAY_RADII_KM, STAY_RADII_MILES, type StayCategory, type StayDuration } from "@/services/accommodation";
import { validateAccommodation } from "@/services/budget";
import { EventDiscovery } from "./EventDiscovery";
import { todayHours } from "@/services/opening-hours";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { locate, nearbyTripPlaces } from "@/lib/api/travel.functions";
import { mapsSearch } from "@/services/maps-links";
import type { DiscoveryKind, DiscoveryPlace } from "@/services/trip-discovery";
import { PlacePhoto } from "./PlacePhoto";
import { SourceBadge } from "./SourceBadge";
const labels = {stays:"Accommodation",shopping:"Shopping",events:"Sports & entertainment"};
export function TripDiscovery({kind,initialQuery=""}:{kind:DiscoveryKind;initialQuery?:string}) {
  const [query,setQuery]=useState(initialQuery), [destination,setDestination]=useState("");
  const [places,setPlaces]=useState<DiscoveryPlace[]>([]),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const [radiusKm,setRadiusKm]=useState(kind==="stays"?STAY_RADII_KM[2]!:5),[cached,setCached]=useState(false);
  const [stayCategory,setStayCategory]=useState<StayCategory>("all"),[duration,setDuration]=useState<StayDuration>("all");
  const [checkin,setCheckin]=useState(""),[checkout,setCheckout]=useState(""),[guests,setGuests]=useState("2");
  async function search(){
    setBusy(true);setCached(false);setStatus("");setPlaces([]);setDestination("");
    try {
      const loc=await locate({data:{query:query.trim()}});
      if(!loc.data){setStatus("Location not found. Try another UK town or postcode.");return;}
      setDestination(loc.data.label);
      const result=await nearbyTripPlaces({data:{lat:loc.data.lat,lng:loc.data.lng,kind,radiusKm}});
      setPlaces(result.data);setCached(!!result.cached);
      setStatus(result.cached?"Live provider unavailable. Showing previously retrieved mapped places; verify before visiting.":!result.liveAvailable?"Live place search is temporarily unavailable. Use the provider links below or retry.":result.data.length===0?"No mapped places found nearby. Try the provider links below.":result.provider==="fsa"?"Showing possible stays registered by the Food Standards Agency as hotels, B&Bs or guest houses. Confirm public overnight accommodation and bookability directly with each property; the register can include food outlets at hotels.":`Mapped places within ${kind==="stays"?Math.round(radiusKm/1.609344)+" miles":radiusKm+" km"}; sorted by distance, not rating.`);
    }catch{setStatus("Search unavailable. Please retry.");}finally{setBusy(false);}
  }
  useEffect(()=>{if(initialQuery.trim().length>=2)void search();},[]);
  const city=destination||query.trim();
  const bookingError=kind==="stays"?validateAccommodation(checkin,checkout,guests):null;
  const providers=kind==="stays"?accommodationProviders(city,checkin,checkout,guests,duration,stayCategory):[];
  const activeDuration=stayDuration(checkin,checkout,duration);
  const selected=stayCategories.find(c=>c.id===stayCategory)!;
  const visiblePlaces=kind==="stays"&&stayCategory!=="all"?places.filter(p=>p.stayCategories?.includes(stayCategory)):places;
  const categorySearch=mapsSearch(selected.search+" near "+city);
  return <section className="mt-6 space-y-5">
    <h2 className="text-2xl font-bold">{kind==="stays"?"Find your perfect stay":labels[kind]}</h2>
    <p className="text-sm text-muted-foreground">{kind==="stays"?"Find your ideal stay: hotels, hostel dormitories, short lets, guest houses and more. Compare current prices and availability with providers.":kind==="events"?"Discover stadiums, theatres and entertainment venues. Check upcoming matches, concerts and comedy tickets with providers.":"Discover shopping centres, markets, gifts and local shops."}</p>
    <div className={kind==="stays"?"space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6":"space-y-4"}>
    <form className="flex max-w-xl gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input aria-label="UK destination" disabled={busy} value={query} maxLength={100} onChange={e=>{setQuery(e.target.value);setDestination("");setPlaces([]);setStatus("");}} placeholder="Town, city or postcode"/><Button disabled={busy||query.trim().length<2}>{busy?"Searching…":kind==="stays"?"Find accommodation":"Search"}</Button></form>
    <label className="flex items-center gap-2 text-sm">Search radius<select value={radiusKm} disabled={busy} onChange={e=>{setRadiusKm(Number(e.target.value));setPlaces([]);setStatus("Search again to apply the new radius.");}} className="rounded-md border bg-card p-2">{kind==="stays"?STAY_RADII_MILES.map((m,i)=><option key={m} value={STAY_RADII_KM[i]}>{m} {m===1?"mile":"miles"}</option>):[2,5,10,20].map(km=><option key={km} value={km}>{km} km</option>)}</select></label>
    {kind==="stays"&&<div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Check-in<Input type="date" value={checkin} onChange={e=>setCheckin(e.target.value)}/></label><label className="text-sm">Check-out<Input type="date" min={checkin||undefined} value={checkout} onChange={e=>setCheckout(e.target.value)}/></label><label className="text-sm">Guests<Input type="number" min={1} max={12} value={guests} onChange={e=>setGuests(e.target.value)}/></label></div>}
    {kind==="stays"&&<div className="space-y-1"><p className="text-sm font-medium">Stay duration</p><div className="flex flex-wrap gap-2">{(["all","daily","weekly","monthly"] as const).map(d=><button key={d} type="button" aria-pressed={activeDuration===d} disabled={!!(checkin&&checkout&&!bookingError)} onClick={()=>setDuration(d)} className={`rounded-full border px-4 py-2 text-sm capitalize ${activeDuration===d?"bg-primary text-primary-foreground":"bg-card"} disabled:cursor-default`}>{d==="all"?"Any duration":d[0]!.toUpperCase()+d.slice(1)}</button>)}</div><p className="text-xs text-muted-foreground">{checkin&&checkout&&!bookingError?"Duration is calculated from your selected dates.":"Choose a duration or enter exact dates. All bookings must be confirmed on the provider."}</p></div>}
    {bookingError&&<p role="alert" className="text-sm text-destructive">{bookingError}</p>}
    </div>
    {kind==="stays"&&<div className="space-y-2"><h3 className="text-sm font-medium">Accommodation type</h3><div className="flex flex-wrap gap-2">{stayCategories.map(c=><button type="button" key={c.id} aria-pressed={stayCategory===c.id} onClick={()=>setStayCategory(c.id)} className={`rounded-full border px-3 py-2 text-sm ${stayCategory===c.id?"bg-primary text-primary-foreground":"bg-card"}`}>{c.label}</button>)}</div></div>}
    {city.length>=2&&<div className="rounded-xl border border-border bg-card p-4 space-y-3"><h3 className="font-semibold">Compare on official providers</h3><div className="flex flex-wrap gap-2">
      {kind==="stays"?<>{bookingError?<Button disabled variant="outline">Compare accommodation prices</Button>:<div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-3">{providers.map(p=><div key={p.id} className="rounded-lg border border-border p-3 space-y-2"><Button asChild variant="outline" className="w-full"><a href={p.href} target="_blank" rel="noreferrer">{p.id==="booking"?"Compare accommodation prices":p.label+" ↗"}</a></Button><p className="text-xs text-muted-foreground">{p.id==="booking"?"Booking.com · ":""}{p.note}</p></div>)}</div>}<Button asChild variant="outline"><a href={categorySearch} target="_blank" rel="noreferrer">Search {selected.label.toLowerCase()} & Google reviews</a></Button></>:kind==="events"?<>{["concerts","sports matches","stand-up comedy"].map(term=><Button key={term} asChild variant="outline"><a href={mapsSearch(term+" "+city)} target="_blank" rel="noreferrer">{term}</a></Button>)}<Button asChild variant="outline"><a href="https://www.ticketmaster.co.uk/" target="_blank" rel="noreferrer">Ticketmaster: dates, prices & tickets</a></Button><Button asChild variant="outline"><a href="https://www.seetickets.com/" target="_blank" rel="noreferrer">See Tickets</a></Button></>:<Button asChild variant="outline"><a href={mapsSearch("shopping markets "+city)} target="_blank" rel="noreferrer">Shopping & Google reviews</a></Button>}
    </div><p className="text-xs text-muted-foreground">{kind==="stays"?"External searches are not imported inventory. Stay type and duration filters are instructions unless stated; confirm exact minimum stay, price, room type, deposit and availability on the provider. No live price or rating sorting.":"Current prices, ratings, schedules and ticket availability are not supplied by OpenStreetMap. Check directly with each provider before booking."}</p></div>}
    {kind==="events"&&city.length>=2&&<EventDiscovery key={city} city={city.split(",")[0]!.trim()}/>}
    {status&&<p role="status" className="text-sm text-muted-foreground">{status}</p>}
    {kind==="stays"&&!busy&&status&&visiblePlaces.length===0&&stayCategory!=="all"&&<p className="text-sm text-muted-foreground">No locally verified {selected.label.toLowerCase()} match this filter. Use the category search and provider links above; do not assume no stays exist.</p>}
    {kind==="stays"&&visiblePlaces.length>0&&<h3 className="text-lg font-semibold">{visiblePlaces.length} nearby places · nearest first</h3>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{visiblePlaces.map(p=><article key={p.id} className="rounded-xl border border-border bg-card p-4"><PlacePhoto id={p.id} name={p.name} lat={p.lat} lng={p.lng} mapsUrl={mapsSearch(p.name+", "+city)}/><SourceBadge source={cached?"reference":"live"}/>{p.provider==="fsa"&&<span className="ml-2 text-xs text-muted-foreground">FSA register</span>}<h3 className="mt-2 font-bold">{p.name}</h3><p className="text-sm text-muted-foreground capitalize">{p.kind} · {kind==="stays"?(p.distance/1.609344).toFixed(1)+" miles":p.distance.toFixed(1)+" km"}</p>{kind==="stays"?<><p className="mt-1 text-xs text-muted-foreground">{p.address||"Address not listed"}</p>{!!p.amenities?.length&&<p className="mt-2 text-sm">{p.amenities.join(" · ")}</p>}<p className="mt-2 text-sm font-medium text-primary">{p.provider==="fsa"?"Confirm accommodation with venue":"Check current price & availability"}</p><p className="text-xs text-muted-foreground">Minimum stay, room type and guest reviews not verified.</p></>:<p className="mt-2 text-sm">Timing (today): {todayHours(p.openingHours)}</p>}{kind!=="stays"&&p.openingHours && <p className="text-xs text-muted-foreground">Published schedule; holiday exceptions may apply.</p>}<div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm"><a href={mapsSearch(`${p.name}, ${p.lat},${p.lng}`)} target="_blank" rel="noopener noreferrer">Directions</a></Button>{kind==="stays"&&<Button asChild size="sm" variant="outline"><a href={mapsSearch(p.name+", "+city)} target="_blank" rel="noreferrer">Check venue & reviews</a></Button>}</div><a href={p.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline">{p.provider==="fsa"?"Food Standards Agency register":"OpenStreetMap source"}</a></article>)}</div>
    <p className="text-xs text-muted-foreground">© OpenStreetMap contributors. {kind==="stays"&&<>Contains Food Standards Agency data under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" className="underline" target="_blank" rel="noreferrer">Open Government Licence</a>. </>}Listings may be incomplete.</p>
  </section>;
}
