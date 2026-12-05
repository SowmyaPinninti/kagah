import { useState } from "react";
import { compareTransport } from "@/lib/api/travel.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { estimateFuelCost } from "@/services/transport-cost";
import { SourceBadge } from "./SourceBadge";

type Result = Awaited<ReturnType<typeof compareTransport>>;
const providers = [
  { mode: "Train (Great Britain)", name: "National Rail", url: "https://www.nationalrail.co.uk/journey-planner/" },
  { mode: "Coach", name: "National Express", url: "https://www.nationalexpress.com/en" },
  { mode: "Bus & train (Northern Ireland)", name: "Translink", url: "https://www.translink.co.uk/JourneyPlanner" },
  { mode: "Taxi / Uber", name: "Uber price estimate", url: "https://www.uber.com/global/en/price-estimate/" },
];

export function TransportComparison() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [quotes,setQuotes]=useState<Record<string,string>>({});
  const [consumption, setConsumption] = useState("6.5");
  const [fuelPrice, setFuelPrice] = useState("1.45");
  const route = result?.road?.data;
  const validFuel = consumption.trim() !== "" && fuelPrice.trim() !== "" &&
    Number.isFinite(Number(consumption)) && Number(consumption) > 0 && Number(consumption) <= 100 &&
    Number.isFinite(Number(fuelPrice)) && Number(fuelPrice) > 0 && Number(fuelPrice) <= 10;
  const fuelCost = route && validFuel ? estimateFuelCost(route.distanceKm, Number(consumption), Number(fuelPrice)) : null;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || from.trim().length < 2 || to.trim().length < 2) return;
    setBusy(true); setError(""); setResult(null); setQuotes({});
    try { setResult(await compareTransport({ data: { from, to } })); }
    catch (e) { setError(e instanceof Error ? e.message : "Couldn't compare routes. Try again."); }
    finally { setBusy(false); }
  };
  const comparable=providers.filter(p=>quotes[p.mode]?.trim() && Number.isFinite(Number(quotes[p.mode])) && Number(quotes[p.mode])>=0).map(p=>({mode:p.mode,cost:Number(quotes[p.mode])})).sort((a,b)=>a.cost-b.cost);
  return (
    <section id="transport" className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card lg:col-span-2">
      <div><h2 className="text-2xl font-bold">Compare ways to travel</h2>
        <p className="mt-1 text-sm text-muted-foreground">Check an estimated driving time and fuel cost, or compare actual ticket and ride prices with travel providers.</p></div>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div><Label htmlFor="transport-from">From</Label><Input id="transport-from" value={from} onChange={e => setFrom(e.target.value)} maxLength={100} placeholder="Town, city or postcode" className="mt-1" /></div>
        <div><Label htmlFor="transport-to">To</Label><Input id="transport-to" value={to} onChange={e => setTo(e.target.value)} maxLength={100} placeholder="Town, city or postcode" className="mt-1" /></div>
        <Button type="submit" disabled={busy || from.trim().length < 2 || to.trim().length < 2}>{busy ? "Checking…" : "Compare"}</Button>
      </form>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && <div className="space-y-3" role="status">
        <p className="font-semibold">{result.from.label} → {result.to.label}</p>
        {result.roadError && <p className="text-sm text-muted-foreground">{result.roadError}</p>}
        {!!result.road && !route && <p className="text-sm text-muted-foreground">No road route was returned for these locations.</p>}
        {route && <article className="space-y-3 rounded-xl border border-border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">Drive</h3><SourceBadge source="live" /></div>
          <p className="text-lg font-semibold">{Math.floor(route.durationMin / 60)}h {route.durationMin % 60}m · {route.distanceKm.toLocaleString("en-GB")} km</p>
          <p className="text-xs text-muted-foreground">Road-network estimate, not live traffic. {result.road?.provider}.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><Label htmlFor="fuel-use">Fuel use (litres / 100 km)</Label><Input id="fuel-use" type="number" min="0.1" max="100" step="0.1" value={consumption} onChange={e => setConsumption(e.target.value)} /></div>
            <div><Label htmlFor="fuel-price">Fuel price (£ / litre)</Label><Input id="fuel-price" type="number" min="0.01" max="10" step="0.01" value={fuelPrice} onChange={e => setFuelPrice(e.target.value)} /></div>
          </div>
          <p className="font-semibold">{fuelCost === null ? "Enter fuel use up to 100 L/100 km and price up to £10/L" : `Illustrative fuel cost: £${fuelCost.toFixed(2)} per vehicle, one way`}</p>
          <p className="text-xs text-muted-foreground">Editable assumptions, not live fuel prices. Excludes parking, tolls, ferry fees and other vehicle costs.</p>
        </article>}
      </div>}
      {result&&<p className="text-sm text-muted-foreground">Enter actual one-way total quotes from the providers below to compare like-for-like costs. {comparable.length>=2 && <strong>Lowest entered quote: {comparable[0]!.mode} (£{comparable[0]!.cost.toFixed(2)}).</strong>}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {providers.map(p => <article key={p.mode} className="rounded-xl border border-border bg-background p-4">
          <h3 className="font-bold">{p.mode}</h3><p className="my-2 text-sm text-muted-foreground">Check journey times, availability and quotes directly. Not retrieved by Kagah.</p>
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-accent underline">Check {p.name} ↗</a>
          {result&&<label className="mt-3 block text-sm">Your total quote (£)<Input type="number" min={0} step="0.01" value={quotes[p.mode]??""} onChange={e=>setQuotes(q=>({...q,[p.mode]:e.target.value}))} placeholder="Enter verified provider quote"/></label>}
        </article>)}
      </div>
      <p className="text-xs text-muted-foreground">Routes: <a href="https://routing.openstreetmap.de/about.html" className="underline">FOSSGIS / OSRM</a>. © <a href="https://www.openstreetmap.org/copyright" className="underline">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" className="underline">Fix the map</a>. Search coordinates are sent to the routing provider, which may log requests. Provider quotes and this fuel estimate are not included in the separate sample trip budget, which still uses illustrative transport assumptions.</p>
    </section>
  );
}
