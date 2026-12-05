import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { locate, nearbyAttractions } from "@/lib/api/travel.functions";
import type { Attraction, GeoLocation, DataSource } from "@/services/types";

const MapView = lazy(() => import("@/components/kagah/MapView"));

export const Route = createFileRoute("/map")({
  validateSearch: z.object({ q: z.string().optional() }),
  head: () => ({ meta: [
    { title: "UK travel map — Kagah" },
    { name: "description", content: "See nearby UK attractions on an interactive OpenStreetMap." },
    { property: "og:title", content: "UK travel map — Kagah" },
    { property: "og:description", content: "Interactive map of nearby UK attractions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MapPage,
});

function MapPage() {
  const { q } = Route.useSearch();
  const [query, setQuery] = useState(q ?? "");
  const [found, setFound] = useState<GeoLocation | null>(null);
  const [places, setPlaces] = useState<Attraction[]>([]);
  const [source, setSource] = useState<DataSource>("live");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const search = async (value: string) => {
    if (!value.trim()) return;
    setBusy(true); setError("");
    try {
      const location = await locate({ data: { query: value.trim() } });
      if (!location.data) {
        setFound(null); setPlaces([]);
        setError("Location not found. Try a full UK postcode, such as SW1A 1AA. Town and city name lookup is not connected yet.");
        return;
      }
      setFound(location.data);
      const result = await nearbyAttractions({ data: { lat: location.data.lat, lng: location.data.lng, categories: [] } });
      setPlaces(result.data); setSource(result.source);
    } catch (e) {
      setPlaces([]);
      setError(e instanceof Error ? e.message : "Map search failed. Please try again.");
    } finally { setBusy(false); }
  };
  useEffect(() => { if (q) void search(q); }, [q]);

  const pins = useMemo(() => places.map((a) => ({
    lat: a.lat, lng: a.lng, label: a.name, kind: "attraction" as const,
  })), [places]);
  const center = useMemo<[number, number] | undefined>(
    () => found ? [found.lat, found.lng] : undefined, [found],
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(query); }}>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="UK postcode, e.g. SW1A 1AA" />
        <Button type="submit" disabled={busy || !query.trim()}>{busy ? "Searching…" : "Find"}</Button>
      </form>
      {found && <div className="flex items-center gap-2 text-sm"><SourceBadge source={source} /> {found.label} · {places.length} mapped attractions</div>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="h-[65vh] overflow-hidden rounded-xl border border-border shadow-card">
        <ClientOnly fallback={<div className="h-full animate-pulse bg-muted" />}>
          <Suspense fallback={<div className="h-full animate-pulse bg-muted" />}><MapView pins={pins} {...(center ? { center } : {})} /></Suspense>
        </ClientOnly>
      </div>
      <p className="text-xs text-muted-foreground">Map tiles and nearby place data use OpenStreetMap. © OpenStreetMap contributors. Place details, opening hours, admission prices and ratings may be incomplete and are not verified by Kagah.</p>
    </div>
  );
}
