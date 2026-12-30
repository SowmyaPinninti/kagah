import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/components/kagah/categories";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Kagah — Discover & plan UK trips" },
    { name: "description", content: "Search UK destinations or postcodes, explore attractions and plan trips with Kagah's AI travel assistant." },
    { property: "og:title", content: "Kagah — Discover & plan UK trips" },
    { property: "og:description", content: "Search UK destinations or postcodes and plan your next trip." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Home,
});

function Home() {
  const [q, setQ] = useState("");
  const nav = useNavigate();
  return (
    <>
      <section className="bg-hero text-foreground">
        <div className="mx-auto max-w-6xl px-4 py-20 md:py-32">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-accent">England · Scotland · Wales · Northern Ireland</p>
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.05] md:text-7xl">Find your next corner of the UK.</h1>
          <p className="mt-6 max-w-xl text-lg text-muted-foreground">Search a town, city or postcode — then let Kagah plan the days around what you love.</p>
          <form className="mt-10 flex max-w-xl flex-col gap-2 rounded-2xl bg-card p-2 shadow-card sm:flex-row"
            onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 2) void nav({ to: "/explore", search: { section: "attractions", q: q.trim() } }); }}>
            <Input value={q} onChange={(e) => setQ(e.target.value)} aria-label="UK destination or postcode" maxLength={100} placeholder="e.g. Shrewsbury, Oxford or EH1 1YZ" className="h-12 border-0 text-base text-foreground shadow-none focus-visible:ring-2" />
            <Button type="submit" disabled={q.trim().length < 2} variant="hero" size="lg" className="h-12">Search</Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-4"><Link to="/explore" search={{}} className="inline-flex text-sm font-medium text-accent underline underline-offset-4">Explore near me →</Link><Link to="/explore" search={{ section: "food", ...(q.trim().length >= 2 ? { q: q.trim() } : {}) }} className="inline-flex text-sm font-medium text-accent underline underline-offset-4">Find food & desserts →</Link></div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-bold">Start with a mood</h2>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-6">
          {CATEGORIES.map((c) => (
            <Link key={c.id} to="/explore" search={{ category: c.id }} className="rounded-xl border border-border bg-card p-4 shadow-card transition hover:-translate-y-0.5">
              <div className="text-2xl">{c.emoji}</div><div className="mt-2 font-semibold">{c.label}</div>
            </Link>
          ))}
        </div>
        <div className="mt-12 grid gap-4 md:grid-cols-2">
          <Link to="/explore" search={{ section: "food" }} className="rounded-2xl border border-border bg-aurora-card p-8 text-foreground md:col-span-2"><h3 className="text-2xl font-bold text-primary">Discover food & desserts →</h3><p className="mt-2 text-muted-foreground">Indian restaurants, British classics, international food, waffles and gelato. Explore menus and check Google reviews.</p></Link>
          <Link to="/planner" className="rounded-2xl border border-border bg-secondary p-8"><h3 className="text-2xl font-bold text-accent">Plan a trip →</h3><p className="mt-2 text-muted-foreground">Dates, budget, interests — get a day-by-day plan.</p></Link>
          <Link to="/assistant" className="rounded-2xl border border-border bg-aurora-card p-8 text-foreground"><h3 className="text-2xl font-bold text-primary">Ask the assistant →</h3><p className="mt-2 text-muted-foreground">Chat about where to go, eat and how to get there.</p></Link>
        </div>
      </section>
    </>
  );
}
