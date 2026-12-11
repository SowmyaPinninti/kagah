import { useEffect, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import { loadPlacePhoto } from "@/lib/api/travel.functions";
import { referencePhoto, nearbyReferencePhoto, dishPhoto, type PlacePhoto as Photo } from "@/services/place-photos";

export function PlacePhoto({ id, name, lat, lng, dishWiki, mapsUrl, hideMapFallback = false }: { id: string; name: string; lat?: number | undefined; lng?: number | undefined; dishWiki?: string | undefined; mapsUrl: string; hideMapFallback?: boolean }) {
  const fixed = referencePhoto(id) ?? (dishWiki ? dishPhoto(dishWiki) : nearbyReferencePhoto(name, lat, lng));
  const [photo, setPhoto] = useState<Photo | null>(fixed ?? null);
  const [broken, setBroken] = useState(false);
  const [retry, setRetry] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if ((fixed && !retry) || (!dishWiki && (lat === undefined || lng === undefined))) return;
    let cancelled = false;
    const fetchPhoto = () => {
      const pageId = /^wiki-\d+$/.test(id) ? Number(id.slice(5)) : undefined;
      void loadPlacePhoto({ data: { title: dishWiki || name, pageId, lat, lng, dish: !!dishWiki } })
        .then(p => { if (!cancelled && p && p.url !== photo?.url) { setPhoto(p); setBroken(false); } }).catch(() => {});
    };
    const target = root.current;
    if (!target || typeof IntersectionObserver === "undefined") { fetchPhoto(); return () => { cancelled = true; }; }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry=>entry.isIntersecting)) { observer.disconnect(); fetchPhoto(); } }, { rootMargin: "120px" });
    observer.observe(target);
    return () => { cancelled = true; observer.disconnect(); };
  }, [id, name, lat, lng, dishWiki, fixed, retry]);
  return <div ref={root} className="mb-3">
    <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border bg-background">
      {photo && !broken ? <img src={photo.url} alt={dishWiki ? `Illustrative photo of ${dishWiki}` : name} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>{setBroken(true);setRetry(true);}} className="h-full w-full object-contain" /> :
        hideMapFallback ? <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground"><ImageIcon className="h-8 w-8" aria-hidden="true"/><span>Verified photo unavailable</span></div> : <a href={mapsUrl} target="_blank" rel="noreferrer" className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground"><ImageIcon className="h-8 w-8" aria-hidden="true" /><span>View place photos on Google Maps ↗</span></a>}
    </div>
    {photo && !broken && <p className="mt-1 break-words text-[11px] text-muted-foreground">{dishWiki && "Illustrative dish photo, not this venue · "}<a href={photo.source} target="_blank" rel="noreferrer" className="underline">{photo.author} / Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline">{photo.license}</a></p>}
  </div>;
}
