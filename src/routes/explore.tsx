import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { CATEGORIES } from "@/components/kagah/categories";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { findAttractions } from "@/services/attractions";

const Cat = z.enum(["heritage", "nature", "museums", "coast", "family", "nightlife"]);
export const Route = createFileRoute("/explore")({
  validateSearch: z.object({ category: Cat.optional() }),
  head: () => ({ meta: [
    { title: "Explore UK attractions — Kagah" },
    { name: "description", content: "Browse UK attractions by category: heritage, nature, museums, coast, family and nightlife." },
    { property: "og:title", content: "Explore UK attractions — Kagah" },
    { property: "og:description", content: "Browse UK attractions by category." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Explore,
});

function Explore() {
  const { category } = Route.useSearch();
  const res = findAttractions(category ? { categories: [category] } : {});
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-4xl font-bold">Explore</h1>
      <div className="mt-6 flex flex-wrap gap-2">
        <Link to="/explore" search={{}} className={`rounded-full border px-4 py-2 text-sm ${!category ? "bg-primary text-primary-foreground" : "bg-card"}`}>All</Link>
        {CATEGORIES.map((c) => (
          <Link key={c.id} to="/explore" search={{ category: c.id }} className={`rounded-full border px-4 py-2 text-sm ${category === c.id ? "bg-primary text-primary-foreground" : "bg-card"}`}>{c.emoji} {c.label}</Link>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><SourceBadge source={res.source} /> {res.data.length} places</div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {res.data.map((a) => (
          <article key={a.id} className="rounded-xl border border-border bg-card p-5 shadow-card">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{a.category} · {a.city}</div>
            <h3 className="mt-1 text-xl font-bold">{a.name}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{a.blurb}</p>
            <div className="mt-4 flex justify-between text-sm"><span>{a.priceGBP ? `~£${a.priceGBP}` : "Free"}</span><span>★ {a.rating}</span></div>
          </article>
        ))}
      </div>
    </div>
  );
}
