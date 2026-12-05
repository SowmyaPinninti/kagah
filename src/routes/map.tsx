import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SourceBadge } from "@/components/kagah/SourceBadge";
import { locate, nearbyAttractions } from "@/lib/api/travel.functions";
import { referenceAttractions } from "@/services/attraction-reference";
import { requestApproximateLocation } from "@/lib/device-location";
import type { Attraction, GeoLocation, Sourced } from "@/services/types";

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
  const [found, setFound] = useState<Sourced<GeoLocation | null> | null>(null);
  const [attractions, setAttractions] = useState<Sourced<Attraction[]> | null>(null);
  const requestId = useRef(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAttractions = useCallback(async (location: GeoLocation, id: number) => {
    setBusy(true); setError("");
    try {
      const result = await nearbyAttractions({ data: { lat: location.lat, lng: location.lng, categories: [] } });
      if (id === requestId.current) setAttractions(result);
    } catch {
      if (id === requestId.current) {
        const fallback = referenceAttractions(location.lat, location.lng);
        if (fallback) setAttractions(fallback);
        else { setAttractions(null); setError("Attractions are temporarily unavailable for this location. Try again."); }
      }
    } finally { if (id === requestId.current) setBusy(false); }
  }, []);

  const search = useCallback(async (value: string | null) => {
    const id = ++requestId.current;
    setError(""); setFound(null); setAttractions(null);
    if (value !== null && value.trim().length < 2) { setBusy(false); return; }
    setBusy(true);
    try {
      const location: Sourced<GeoLocation | null> = value === null
        ? { source: "live", provider: "Device location (approximate)", data: {
            query: "", label: "Near your location", region: "", ...await requestApproximateLocation(),
          } }
        : await locate({ data: { query: value.trim() } });
      if (id !== requestId.current) return;
      if (!location.data) {
        setError("Location not found. Try another UK town, city or full postcode.");
        return;
      }
      if (value === null) setQuery("");
      setFound(location);
      await loadAttractions(location.data, id);
    } catch (e) {
      if (id === requestId.current) setError(e instanceof Error ? e.message : "Map search failed. Please try again.");
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }, [loadAttractions]);
  useEffect(() => {
    setQuery(q ?? "");
    void search(q ?? "");
    return () => { requestId.current++; };
  }, [q, search]);

  const pins = useMemo(() => [
    ...(found?.data ? [{ lat: found.data.lat, lng: found.data.lng, label: found.data.label, kind: "place" as const }] : []),
    ...(attractions?.data ?? []).map((a) => ({
      lat: a.lat, lng: a.lng, label: a.name, kind: "attraction" as const,
    })),
  ], [found, attractions]);
  const center = useMemo<[number, number] | undefined>(
    () => found?.data ? [found.data.lat, found.data.lng] : undefined, [found],
  );

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6">
      <h1 className="text-3xl font-bold">Explore the map</h1>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search(query); }}>
        <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="UK destination or postcode" maxLength={100} placeholder="e.g. Oxford or SW1A 1AA" />
        <Button type="submit" disabled={busy || query.trim().length < 2}>{busy ? "Searching…" : "Find"}</Button>
      </form>
      <div className="flex flex-wrap items-center gap-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void search(null)}>Use my location</Button><p className="text-xs text-muted-foreground">Only with your permission. Approximate coordinates are sent to Kagah and OpenStreetMap or Wikipedia place-search services to find nearby attractions.</p></div>
      {found?.data && <div role="status" className="flex flex-wrap items-center gap-2 text-sm"><SourceBadge source={found.source} /> {found.data.label} · {found.provider}</div>}
      {attractions && <div className="flex flex-wrap items-center gap-2 text-sm"><SourceBadge source={attractions.source} /> {attractions.data.length} mapped attractions · {attractions.provider}</div>}
      {attractions?.source === "reference" && <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"><p role="status" className="text-sm text-muted-foreground">Live results unavailable. Showing a small set of source-linked reference landmarks.</p><Button type="button" variant="outline" disabled={busy} onClick={() => { if (found?.data) void loadAttractions(found.data, ++requestId.current); }}>Try live again</Button><ul className="flex flex-wrap gap-3 text-sm">{attractions.data.map(a => <li key={a.id}><a className="underline" href={a.detailsUrl} target="_blank" rel="noreferrer">{a.name}</a></li>)}</ul></div>}
      {busy && found?.data && <p className="text-sm text-muted-foreground">Loading nearby attractions…</p>}
      {error && <div className="flex flex-wrap items-center gap-3"><p role="alert" className="text-sm text-destructive">{error}</p>{found?.data && <Button type="button" variant="outline" disabled={busy} onClick={() => { if (found.data) void loadAttractions(found.data, ++requestId.current); }}>Retry attractions</Button>}</div>}
      <div className="h-[65vh] overflow-hidden rounded-xl border border-border shadow-card">
        <ClientOnly fallback={<div className="h-full animate-pulse bg-muted" />}>
          <Suspense fallback={<div className="h-full animate-pulse bg-muted" />}><MapView pins={pins} {...(center ? { center } : {})} /></Suspense>
        </ClientOnly>
      </div>
      <p className="text-xs text-muted-foreground">Place-name search: <a className="underline" href="https://open-meteo.com/">Open-Meteo</a> / <a className="underline" href="https://www.geonames.org/">GeoNames</a>. Map tiles use OpenStreetMap. © OpenStreetMap contributors. Nearby places may also come from Wikipedia or labelled reference data. Results are limited to named mapped places within 5 km; coverage may be incomplete. Place details, opening hours, admission prices and ratings may be incomplete and are not verified by Kagah.</p>
    </div>
  );
}
