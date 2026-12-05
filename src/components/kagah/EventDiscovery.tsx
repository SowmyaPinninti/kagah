import { useState } from "react";
import { upcomingEvents } from "@/lib/api/travel.functions";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { mapsSearch } from "@/services/maps-links";
export function EventDiscovery({city}:{city:string}){
  const [keyword,setKeyword]=useState(""),[result,setResult]=useState<Awaited<ReturnType<typeof upcomingEvents>>|null>(null),[busy,setBusy]=useState(false);
  async function search(){setBusy(true);setResult(null);try{setResult(await upcomingEvents({data:{city,keyword}}));}catch{setResult({status:"unavailable",data:[]});}finally{setBusy(false);}}
  return <div className="space-y-4 rounded-xl border border-border bg-card p-4">
    <h3 className="text-xl font-bold">Upcoming events & tickets</h3><p className="text-sm text-muted-foreground">Search by artist, sport or show. Ticketmaster provides listed event status, not real-time seat inventory.</p>
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();void search();}}><Input value={keyword} maxLength={100} onChange={e=>setKeyword(e.target.value)} placeholder="BTS, football, comedy…" aria-label="Event keyword"/><Button disabled={busy}>{busy?"Checking…":"Find events"}</Button></form>
    {result?.status==="unconfigured"&&<p role="status" className="text-sm text-muted-foreground">Live event feed is not connected yet. Use Ticketmaster or See Tickets links above to check actual listings.</p>}
    {result?.status==="unavailable"&&<p role="status" className="text-sm text-muted-foreground">Event feed temporarily unavailable. Retry or check the ticket providers.</p>}
    {result?.status==="live"&&!result.data.length&&<p role="status" className="text-sm text-muted-foreground">No matching events returned by Ticketmaster. Try another keyword or city.</p>}
    <div className="grid gap-3 sm:grid-cols-2">{result?.data.map(e=><article key={e.id} className="rounded-xl border border-border p-3 space-y-2">{e.image&&<img loading="lazy" alt={e.name} src={e.image} className="h-40 w-full rounded-lg object-cover"/>}<p className="text-xs text-accent">Ticketmaster · Live listing</p><h4 className="font-bold">{e.name}</h4><p className="text-sm">{e.category} · {e.date||"Date TBC"} {e.time.slice(0,5)} · {e.venue}</p><p className="text-sm">{e.price} per ticket (listed range, fees may vary)</p><p className="text-xs">Event status: {e.status}. Check seller for actual seat availability.</p><div className="flex flex-wrap gap-2"><Button asChild size="sm"><a href={e.url} target="_blank" rel="noreferrer">Check tickets</a></Button><Button asChild size="sm" variant="outline"><a href={mapsSearch(e.venue+", "+city)} target="_blank" rel="noreferrer">Venue map</a></Button></div></article>)}</div>
  </div>;
}
