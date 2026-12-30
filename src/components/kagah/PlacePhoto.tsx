import { useEffect, useRef, useState } from "react";
import { ImageIcon } from "lucide-react";
import { loadPlacePhoto } from "@/lib/api/travel.functions";
import { referencePhoto, nearbyReferencePhoto, dishPhoto, type PlacePhoto as Photo } from "@/services/place-photos";

type Props = { id: string; name: string; lat?: number | undefined; lng?: number | undefined; dishWiki?: string | undefined; mapsUrl: string; hideMapFallback?: boolean };

export function PlacePhoto(props: Props) {
  // A reused result card must never show the previous venue's photo.
  return <PhotoSlot key={JSON.stringify([props.id,props.name,props.lat,props.lng,props.dishWiki])} {...props} />;
}

function PhotoSlot({ id, name, lat, lng, dishWiki, mapsUrl, hideMapFallback = false }: Props) {
  const fixed = referencePhoto(id) ?? (dishWiki ? dishPhoto(dishWiki) : nearbyReferencePhoto(name, lat, lng));
  const canLookup = !!dishWiki || (lat !== undefined && lng !== undefined);
  const [photo, setPhoto] = useState<Photo | null>(fixed ?? null);
  const failedUrl = useRef<string | undefined>(undefined);
  const [attempt,setAttempt] = useState(0);
  const [status,setStatus] = useState<"waiting" | "loading" | "ready" | "empty">(fixed ? "ready" : canLookup ? "waiting" : "empty");
  const root = useRef<HTMLDivElement>(null);
  const automaticRetry = useRef(false);
  useEffect(() => {
    if ((fixed && attempt === 0) || !canLookup) return;
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const cleanUp = () => { cancelled = true; clearTimeout(timeout); };
    const fetchPhoto = () => {
      setStatus("loading");
      // A stalled server request must not leave a visible card loading indefinitely.
      timeout = setTimeout(() => { cancelled = true; setPhoto(null); setStatus("empty"); }, 35000);
      const pageId = !dishWiki && /^wiki-\d+$/.test(id) ? Number(id.slice(5)) : undefined;
      void loadPlacePhoto({ data: { title: dishWiki || name, pageId, lat, lng, dish: !!dishWiki, excludeUrl:failedUrl.current, refresh:attempt>0 } })
        .then(p => { clearTimeout(timeout); if (!cancelled) { setPhoto(p); setStatus(p ? "ready" : "empty"); } })
        .catch(() => { clearTimeout(timeout); if (!cancelled) { setPhoto(null); setStatus("empty"); } });
    };
    const target = root.current;
    if (!target || typeof IntersectionObserver === "undefined") { fetchPhoto(); return cleanUp; }
    const observer = new IntersectionObserver(entries => { if (entries.some(entry=>entry.isIntersecting)) { observer.disconnect(); fetchPhoto(); } }, { rootMargin: "120px" });
    observer.observe(target);
    return () => { cleanUp(); observer.disconnect(); };
  }, [id, name, lat, lng, dishWiki, fixed, canLookup, attempt]);
  const unavailable = status === "empty";
  const retry = () => { setStatus("waiting"); setAttempt(n=>n+1); };
  const imageError = () => {
    if(photo?.fallbackUrl&&photo.url!==photo.fallbackUrl){setPhoto({...photo,url:photo.fallbackUrl});return;}
    failedUrl.current = photo?.url;
    setPhoto(null);
    if (canLookup && !automaticRetry.current) { automaticRetry.current = true; retry(); }
    else setStatus("empty");
  };
  return <div ref={root} className="mb-3">
    <div className="aspect-[16/10] overflow-hidden rounded-lg border border-border bg-background">
      {photo ? <img src={photo.url} alt={dishWiki ? `Illustrative photo of ${dishWiki}` : photo.caption || name} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={imageError} className="h-full w-full object-contain" /> :
        <div className="flex h-full flex-col items-center justify-center gap-2 px-3 text-center text-sm text-muted-foreground">
          <ImageIcon className="h-8 w-8" aria-hidden="true"/>
          <span role="status">{unavailable ? "Verified photo unavailable" : status === "loading" ? "Looking for a verified photo…" : "Photo loads when visible"}</span>
          {unavailable && !hideMapFallback && <a href={mapsUrl} target="_blank" rel="noreferrer" className="underline">View place photos on Google Maps ↗</a>}
          {unavailable && canLookup && <button type="button" className="underline text-xs" onClick={retry}>Retry photo</button>}
        </div>}
    </div>
    {photo && <p className="mt-1 break-words text-[11px] text-muted-foreground">{dishWiki && "Illustrative dish photo, not this venue · "}{photo.caption && <>{photo.caption} · </>}{photo.verificationUrl && <><a href={photo.verificationUrl} target="_blank" rel="noreferrer" className="underline">Venue identity source</a> · </>}<a href={photo.source} target="_blank" rel="noreferrer" className="underline">{photo.author} / Wikimedia Commons</a> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline">{photo.license}</a></p>}
  </div>;
}
