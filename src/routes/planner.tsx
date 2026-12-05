import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/components/kagah/categories";
import { TransportComparison } from "@/components/kagah/TransportComparison";
import { BudgetCard } from "@/components/kagah/ResultCards";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { planTrip } from "@/lib/api/travel.functions";
import { MOCK_PLACES } from "@/services/mockData";
import { validateTripDates } from "@/services/budget";
import type { AttractionCategory } from "@/services/types";

export const Route = createFileRoute("/planner")({
  head: () => ({ meta: [
    { title: "Trip planner — Kagah" },
    { name: "description", content: "Enter dates, budget and interests to get a day-by-day UK itinerary and cost estimate." },
    { property: "og:title", content: "Trip planner — Kagah" },
    { property: "og:description", content: "Plan a UK trip by dates, budget and interests." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Planner,
});

type Result = Awaited<ReturnType<typeof planTrip>>;

function Planner() {
  const [f, setF] = useState({ destination: "York", origin: "London", startDate: "", endDate: "", travellers: 2, budgetGBP: 800 });
  const [interests, setInterests] = useState<AttractionCategory[]>(["heritage"]);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toggle = (c: AttractionCategory) => setInterests((s) => s.includes(c) ? s.filter((x) => x !== c) : [...s, c]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = validateTripDates(f.startDate, f.endDate)
      ?? (!Number.isInteger(f.travellers) || f.travellers < 1 || f.travellers > 12 ? "Travellers must be between 1 and 12." : null)
      ?? (!Number.isFinite(f.budgetGBP) || f.budgetGBP < 0 ? "Budget must be £0 or more." : null);
    setError(problem); if (problem) return;
    setBusy(true);
    try { setRes(await planTrip({ data: { ...f, interests } })); }
    catch { setError("Couldn't build the plan. Please check your details and try again."); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[380px_1fr]">
      <form noValidate onSubmit={submit} className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-card">
        <h1 className="text-3xl font-bold">Plan a trip</h1>
        <div><Label>Destination</Label>
          <select className="mt-1 h-9 w-full rounded-md border border-input bg-background px-3 text-sm" value={f.destination} onChange={(e) => setF({ ...f, destination: e.target.value })}>
            {MOCK_PLACES.map((p) => <option key={p.label}>{p.label}</option>)}
          </select></div>
        <div><Label>Travelling from</Label><Input className="mt-1" value={f.origin} onChange={(e) => setF({ ...f, origin: e.target.value })} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Start</Label><Input className="mt-1" type="date" required value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></div>
          <div><Label>End</Label><Input className="mt-1" type="date" required min={f.startDate} value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div><Label>Travellers</Label><Input className="mt-1" type="number" min={1} max={12} value={f.travellers} onChange={(e) => setF({ ...f, travellers: Number(e.target.value) })} /></div>
          <div><Label>Budget (£)</Label><Input className="mt-1" type="number" min={0} value={f.budgetGBP} onChange={(e) => setF({ ...f, budgetGBP: Number(e.target.value) })} /></div>
        </div>
        <div><Label>Interests</Label>
          <div className="mt-2 flex flex-wrap gap-2">{CATEGORIES.map((c) => (
            <button type="button" key={c.id} onClick={() => toggle(c.id)} className={`rounded-full border px-3 py-1 text-sm ${interests.includes(c.id) ? "bg-primary text-primary-foreground" : "bg-background"}`}>{c.emoji} {c.label}</button>
          ))}</div></div>
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
        <Button type="submit" variant="hero" className="w-full" disabled={busy}>{busy ? "Planning…" : "Build my plan"}</Button>
      </form>
      <section>
        {!res ? <div className="flex h-full min-h-60 items-center justify-center rounded-2xl border border-dashed border-border text-muted-foreground">Your itinerary will appear here.</div> : (
          <div className="space-y-4">
            <div className="flex items-center gap-3"><h2 className="text-3xl font-bold">{res.itinerary.destination}</h2><SourceBadge source={res.source} /></div>
            <div className="rounded-xl border border-border bg-card p-4 shadow-card"><BudgetCard b={res.itinerary.budget} /></div>
            {res.itinerary.days.map((d) => (
              <div key={d.day} className="rounded-xl border border-border bg-card p-4 shadow-card">
                <div className="font-display text-lg font-bold">Day {d.day} <span className="text-sm font-normal text-muted-foreground">· {d.date}</span></div>
                <ul className="mt-2 space-y-1 text-sm">{d.items.map((it, i) => <li key={i} className="flex gap-3"><span className="w-12 text-muted-foreground">{it.time}</span>{it.title}</li>)}</ul>
              </div>
            ))}
          </div>
        )}
      </section>
      <TransportComparison />
    </div>
  );
}
