import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { CATEGORIES } from "@/components/kagah/categories";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { locate, nearbyAttractions } from "@/lib/api/travel.functions";
import type { Attraction, AttractionCategory, DataSource } from "@/services/types";

const Cat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife"]);
export const Route = createFileRoute("/explore")({
  validateSearch: z.object({ category: Cat.optional() }),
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
  const { category } = Route.useSearch();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<Attraction[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [provider, setProvider] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const search = async () => {
    if (!query.trim()) return;
    setBusy(true); setError(""); setItems([]);
    try {
      const location = await locate({ data: { query: query.trim() } });
      if (!location.data) {
        setError("We couldn't find that location. Try a full UK postcode, such as SW1A 1AA. Town and city name lookup is not connected yet.");
        return;
      }
      const result = await nearbyAttractions({ data: {
        lat: location.data.lat, lng: location.data.lng,
        categories: category ? [category as AttractionCategory] : [],
      } });
      setItems(result.data); setSource(result.source); setProvider(result.provider);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-bold">Explore</h1>
      <p className="mt-2 text-sm text-muted-foreground">Find real places around a UK postcode. Attraction data is sourced from OpenStreetMap.</p>
      <form className="mt-5 flex max-w-xl gap-2" onSubmit={(e) => { e.preventDefault(); void search(); }}>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Enter a UK postcode, e.g. SW1A 1AA" />
        <Button type="submit" disabled={busy || !query.trim()}>{busy ? "Searching…" : "Search"}</Button>
      </form>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/explore" search={{}} className={`rounded-full border px-4 py-2 text-sm ${!category ? "bg-primary text-primary-foreground" : "bg-card"}`}>All</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.id} to="/explore" search={{ category: c.id }} className={`rounded-full border px-4 py-2 text-sm ${category === c.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>{c.emoji} {c.label}</Link>
        ))}
      </div>
      {provider && <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><SourceBadge source={source} /> {items.length} places · {provider}</div>}
      {error && <p role="alert" className="mt-5 rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
      {!error && provider && items.length === 0 && <p className="mt-5 text-sm text-muted-foreground">No mapped places found in this category within 5 km. Try another category or postcode.</p>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{a.category} · {a.city}</div>
            <h3 className="mt-1 text-xl font-bold">{a.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{a.blurb}</p>
            <div className="mt-4 flex justify-between text-sm">
              <span>{a.priceGBP === undefined ? "Admission price not available" : a.priceGBP === 0 ? "Free" : `£${a.priceGBP}`}</span>
              <span>{a.rating === undefined ? "No rating data" : `★ ${a.rating}`}</span>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-8 text-xs text-muted-foreground">© OpenStreetMap contributors · OpenStreetMap data is community-maintained. Opening hours, admission prices and ratings are not verified here.</p>
    </div>
  );
}
