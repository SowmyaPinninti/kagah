import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { locate } from "@/lib/api/travel.functions";
import { MOCK_ATTRACTIONS, MOCK_RESTAURANTS } from "@/services/mockData";
import type { GeoLocation, DataSource } from "@/services/types";

const MapView = lazy(() => import("@/components/kagah/MapView"));

export const Route = createFileRoute("/map")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({ meta: [
    { title: "UK travel map — Kagah" },
    { name: "description", content: "See attractions, restaurants and places across the UK on an interactive map." },
    { property: "og:title", content: "UK travel map — Kagah" },
    { property: "og:description", content: "Interactive map of UK attractions and places to eat." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MapPage,
});

function MapPage() {
  const { q } = Route.useSearch();
  const [query, setQuery] = useState(q ?? "");
  const [found, setFound] = useState<{ loc: GeoLocation | null; source: DataSource } | null>(null);
  const [busy, setBusy] = useState(false);

  const search = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true);
    try { const r = await locate({ data: { query: value } }); setFound({ loc: r.data, source: r.source }); } finally { setBusy(false); }
  };
  useEffect(() => { if (q) void search(q); }, [q]);

  const pins = useMemo(() => [
    ...MOCK_ATTRACTIONS.map((a) => ({ lat: a.lat, lng: a.lng, label: `${a.name} (sample)`, kind: "attraction" as const })),
    ...MOCK_RESTAURANTS.map((r) => ({ lat: r.lat, lng: r.lng, label: `${r.name} (sample)`, kind: "food" as const })),
    ...(found?.loc ? [{ lat: found.loc.lat, lng: found.loc.lng, label: found.loc.label, kind: "place" as const }] : []),
  ], [found]);
  const center = useMemo<[number, number] | undefined>(() => found?.loc ? [found.loc.lat, found.loc.lng] : undefined, [found]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(query); }}>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Town or postcode, e.g. SW1A 1AA" />
        <Button type="submit" disabled={busy}>{busy ? "…" : "Find"}</Button>
      </form>
      {found && (
        <div className="flex items-center gap-2 text-sm">
          <SourceBadge source={found.source} />
          {found.loc ? <span>{found.loc.label} · {found.loc.region}</span> : <span className="text-muted-foreground">No match. Town search currently covers only 6 sample places (London, Edinburgh, Bath, York, Cardiff, Lake District); full UK postcodes are looked up live.</span>}
        </div>
      )}
      <div className="h-[65vh] overflow-hidden rounded-xl border border-border shadow-card">
        <ClientOnly fallback={<div className="h-full animate-pulse bg-muted" />}>
          <Suspense fallback={<div className="h-full animate-pulse bg-muted" />}><MapView pins={pins} {...(center ? { center } : {})} /></Suspense>
        </ClientOnly>
      </div>
      <p className="text-xs text-muted-foreground">Green = attractions, orange = food (both sample data). Postcodes are looked up live via postcodes.io.</p>
    </div>
  );
}
