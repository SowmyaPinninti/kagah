import { EventDiscovery } from "./EventDiscovery";
import { todayHours } from "@/services/opening-hours";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { locate, nearbyTripPlaces } from "@/lib/api/travel.functions";
import { mapsDirections, mapsSearch } from "@/services/maps-links";
import type { DiscoveryKind, DiscoveryPlace } from "@/services/trip-discovery";
import { PlacePhoto } from "./PlacePhoto";
import { SourceBadge } from "./SourceBadge";
const labels = {stays:"Accommodation",shopping:"Shopping",events:"Sports & entertainment"};
export function TripDiscovery({kind,initialQuery=""}:{kind:DiscoveryKind;initialQuery?:string}) {
  const [query,setQuery]=useState(initialQuery), [destination,setDestination]=useState("");
  const [places,setPlaces]=useState<DiscoveryPlace[]>([]),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
  const [checkin,setCheckin]=useState(""),[checkout,setCheckout]=useState(""),[guests,setGuests]=useState("2");
  async function search(){
    setBusy(true);setStatus("");setPlaces([]);setDestination("");
    try {
      const loc=await locate({data:{query:query.trim()}});
      if(!loc.data){setStatus("Location not found. Try another UK town or postcode.");return;}
      setDestination(loc.data.label);
      const result=await nearbyTripPlaces({data:{lat:loc.data.lat,lng:loc.data.lng,kind}});
      setPlaces(result.data);
      setStatus(!result.liveAvailable?"Live place search is temporarily unavailable. Use the provider links below or retry.":result.data.length===0?"No mapped places found nearby. Try the provider links below.":"Mapped places within 5 km; sorted by distance, not rating.");
    }catch{setStatus("Search unavailable. Please retry.");}finally{setBusy(false);}
  }
  const city=destination||query.trim();
  const booking=new URLSearchParams({ss:city,group_adults:guests});
  if(checkin&&checkout&&checkout>checkin){booking.set("checkin",checkin);booking.set("checkout",checkout);}
  return <section className="mt-6 space-y-5">
    <h2 className="text-2xl font-bold">{labels[kind]}</h2>
    <p className="text-sm text-muted-foreground">{kind==="stays"?"Find hotels, hostels and guest houses. Compare current rates and guest reviews on booking sites.":kind==="events"?"Discover stadiums, theatres and entertainment venues. Check upcoming matches, concerts and comedy tickets with providers.":"Discover shopping centres, markets, gifts and local shops."}</p>
    <form className="flex max-w-xl gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input aria-label="UK destination" value={query} maxLength={100} onChange={e=>setQuery(e.target.value)} placeholder="Town, city or postcode"/><Button disabled={busy||query.trim().length<2}>{busy?"Searching…":"Search"}</Button></form>
    {kind==="stays"&&<div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Check-in<Input type="date" value={checkin} onChange={e=>setCheckin(e.target.value)}/></label><label className="text-sm">Check-out<Input type="date" min={checkin||undefined} value={checkout} onChange={e=>setCheckout(e.target.value)}/></label><label className="text-sm">Guests<Input type="number" min={1} max={12} value={guests} onChange={e=>setGuests(e.target.value)}/></label></div>}
    {city.length>=2&&<div className="rounded-xl border border-border bg-card p-4 space-y-3"><h3 className="font-semibold">Compare on official providers</h3><div className="flex flex-wrap gap-2">
      {kind==="stays"?<><Button asChild variant="outline"><a href={"https://www.booking.com/searchresults.html?"+booking} target="_blank" rel="noreferrer">Compare accommodation prices</a></Button><Button asChild variant="outline"><a href={mapsSearch("budget hotels and hostels "+city)} target="_blank" rel="noreferrer">Hotels & Google reviews</a></Button></>:kind==="events"?<>{["concerts","sports matches","stand-up comedy"].map(term=><Button key={term} asChild variant="outline"><a href={mapsSearch(term+" "+city)} target="_blank" rel="noreferrer">{term}</a></Button>)}<Button asChild variant="outline"><a href="https://www.ticketmaster.co.uk/" target="_blank" rel="noreferrer">Ticketmaster: dates, prices & tickets</a></Button><Button asChild variant="outline"><a href="https://www.seetickets.com/" target="_blank" rel="noreferrer">See Tickets</a></Button></>:<Button asChild variant="outline"><a href={mapsSearch("shopping markets "+city)} target="_blank" rel="noreferrer">Shopping & Google reviews</a></Button>}
    </div><p className="text-xs text-muted-foreground">Current prices, ratings, schedules and ticket availability are not supplied by OpenStreetMap. Check directly with each provider before booking.</p></div>}
    {kind==="events"&&city.length>=2&&<EventDiscovery key={city} city={city.split(",")[0]!.trim()}/>}
    {status&&<p role="status" className="text-sm text-muted-foreground">{status}</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{places.map(p=><article key={p.id} className="rounded-xl border border-border bg-card p-4"><PlacePhoto id={p.id} name={p.name} lat={p.lat} lng={p.lng} mapsUrl={mapsSearch(p.name+", "+city)}/><SourceBadge source="live"/><h3 className="mt-2 font-bold">{p.name}</h3><p className="text-sm text-muted-foreground capitalize">{p.kind} · {p.distance.toFixed(1)} km</p><p className="mt-2 text-sm">Timing (today): {todayHours(p.openingHours)}</p>{p.openingHours && <p className="text-xs text-muted-foreground">Published schedule; holiday exceptions may apply.</p>}<div className="mt-3 flex flex-wrap gap-2"><Button asChild size="sm"><a href={mapsDirections(p.lat+","+p.lng)} target="_top" rel="noopener noreferrer">Directions</a></Button><Button asChild size="sm" variant="outline"><a href={mapsSearch(p.name+", "+city)} target="_blank" rel="noreferrer">Details & reviews</a></Button></div><a href={p.sourceUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs underline">OpenStreetMap source</a></article>)}</div>
    <p className="text-xs text-muted-foreground">© OpenStreetMap contributors. Listings may be incomplete.</p>
  </section>;
}
