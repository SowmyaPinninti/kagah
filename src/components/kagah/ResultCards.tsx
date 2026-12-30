import { Link } from "@tanstack/react-router";
import type { AgentCard, BudgetBreakdown } from "@/services/types";
import { SourceBadge } from "./SourceBadge";
import { BUDGET_ASSUMPTIONS } from "@/services/budget";

const gbp = (n: number) => `£${Math.round(n).toLocaleString("en-GB")}`;

export function BudgetCard({ b }: { b: BudgetBreakdown }) {
  const rows: [string, number][] = [["Accommodation", b.accommodation], ["Food", b.food], ["Activities", b.activities], ["Transport", b.transport]];
  return (
    <div className="space-y-1 text-sm">
      {rows.map(([k, v]) => <div key={k} className="flex justify-between"><span className="text-muted-foreground">{k}</span><span>{gbp(v)}</span></div>)}
      <div className="flex justify-between border-t border-border pt-1 font-semibold"><span>Estimated total ({b.nights} nights)</span><span>{gbp(b.total)}</span></div>
      <div className={`font-semibold ${b.withinBudget ? "text-primary" : "text-destructive"}`}>
        {b.withinBudget ? `${gbp(b.remaining)} under your ${gbp(b.budget)} budget` : `${gbp(-b.remaining)} over your ${gbp(b.budget)} budget`}
      </div>
      <p className="pt-1 text-xs text-muted-foreground">
        Illustrative estimate, not verified prices: £{BUDGET_ASSUMPTIONS.accommodationPerNightPerRoom}/room/night (2 people per room), £{BUDGET_ASSUMPTIONS.foodPerPersonPerDay} food and £{BUDGET_ASSUMPTIONS.activitiesPerPersonPerDay} activities per person per day.
      </p>
    </div>
  );
}

const TITLES: Record<AgentCard["type"], string> = { attractions: "Things to do", restaurants: "Places to eat", transport: "Getting there", budget: "Budget estimate", location: "Location", discovery: "Explore more" };

export function ResultCard({ card }: { card: AgentCard }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="mb-3 flex items-center justify-between"><h4 className="font-display text-lg font-bold">{TITLES[card.type]}</h4><SourceBadge source={card.source} /></div>
      {card.type === "location" && <p className="text-sm">{card.location.label} · {card.location.region} ({card.location.lat.toFixed(3)}, {card.location.lng.toFixed(3)})</p>}
      {card.type === "attractions" && <ul className="space-y-1 text-sm">{card.items.map((a) => <li key={a.id} className="flex justify-between"><span>{a.name} <span className="text-muted-foreground">· {a.city}</span></span><span>{a.priceGBP === undefined ? "Price unavailable" : a.priceGBP === 0 ? "Free" : gbp(a.priceGBP)}</span></li>)}{!card.items.length && <li className="text-muted-foreground">Nothing matched.</li>}</ul>}
      {card.type === "restaurants" && <ul className="space-y-1 text-sm">{card.items.map((r) => <li key={r.id} className="flex justify-between"><span>{r.name} <span className="text-muted-foreground">· {r.cuisine}</span></span><span>~{gbp(r.avgPerPersonGBP)}pp</span></li>)}</ul>}
      {card.type === "transport" && <ul className="space-y-1 text-sm">{card.items.map((t) => <li key={t.mode} className="flex justify-between capitalize"><span>{t.mode}</span><span>{Math.floor(t.durationMin / 60)}h {t.durationMin % 60}m · ~{gbp(t.fareGBP)}</span></li>)}</ul>}
      {card.type === "discovery" && <Link className="text-sm underline" to="/explore" search={{section:card.section,q:card.query ?? card.destination,foodCategory:card.foodCategory}}>Open {card.section === "stays" ? "accommodation" : card.section} in {card.destination}</Link>}
      {card.type === "budget" && <BudgetCard b={card.budget} />}
    </div>
  );
}
