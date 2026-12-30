import { stayReferences } from "./accommodation-reference";
import { distanceKm, referenceAttractions } from "./attraction-reference";

export interface PlacePhoto { url: string; source: string; author: string; license: string; licenseUrl: string; caption?: string; verificationUrl?: string; fallbackUrl?:string }
const commons = "https://commons.wikimedia.org";
export function commonsPhoto(file: string, author: string, license: string, licenseUrl: string): PlacePhoto {
  const encoded = encodeURIComponent(file.replace(/ /g, "_"));
  return { url: commons + "/wiki/Special:FilePath/" + encoded + "?width=640",
    source: commons + "/wiki/File:" + encoded, author, license, licenseUrl };
}
const sa = (version: string) => "https://creativecommons.org/licenses/by-sa/" + version + "/";
const reference: Record<string, PlacePhoto> = {
  "ref-shrewsbury-castle": commonsPhoto("Shrewsbury Castle.jpg", "P Fletcher", "CC BY-SA 2.0", sa("2.0")),
  "ref-shrewsbury-abbey": commonsPhoto("ShrewsburyAbbey.JPG", "JohnArmagh", "Public domain", "https://creativecommons.org/publicdomain/mark/1.0/"),
  "ref-shrewsbury-quarry": commonsPhoto("The Quarry, Shrewsbury - geograph.org.uk - 8416010.jpg", "Eirian Evans", "CC BY-SA 2.0", sa("2.0")),
  "ref-tower-london": commonsPhoto("Exterior of Tower of London.jpg", "SkyRose18", "CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
  "ref-british-museum": commonsPhoto("British Museum Facade.JPG", "Ludi Ling", "CC BY-SA 3.0", sa("3.0")),
  "ref-westminster-abbey": commonsPhoto("Westminster Abbey exterior.jpg", "Bernard Gagnon", "CC BY-SA 3.0", sa("3.0")),
  "ref-edinburgh-castle": commonsPhoto("Edinburgh's castle.jpg", "Agusto757", "CC BY-SA 3.0 Spain", "https://creativecommons.org/licenses/by-sa/3.0/es/"),
  "ref-national-museum-scotland": commonsPhoto("National Museum of Scotland 06.jpg", "FrDr", "CC BY-SA 4.0", sa("4.0")),
  "ref-ashmolean": commonsPhoto("The Ashmolean Museum, Oxford - geograph.org.uk - 4470819.jpg", "John Welford", "CC BY-SA 2.0", sa("2.0")),
  "ref-history-science-oxford": commonsPhoto("Museum of the History of Science, Oxford.jpg", "Mike Peel (www.mikepeel.net)", "CC BY-SA 4.0", sa("4.0")),
};
const dishes: Record<string, PlacePhoto> = {
  "Paneer tikka": commonsPhoto("Panner Tikka.jpg", "Aditya R Kamath", "CC BY-SA 4.0", sa("4.0")),
  "Fish and chips": commonsPhoto("CFC Fish And Chips.jpg", "SDL Anurudda", "CC BY-SA 4.0", sa("4.0")),
  "Gelato": commonsPhoto("Gelato! (4533970642).jpg", "Mack Male", "CC BY-SA 2.0", sa("2.0")),
  "Egg waffle": commonsPhoto("Egg waffle - sarah stierch.jpg", "Sarah Stierch", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
  "Momo (food)": commonsPhoto("Momo nepal.jpg", "Kushal Goyal", "CC BY-SA 3.0", sa("3.0")),
  "Sushi": commonsPhoto("Sushi.JPG", "FlipTable", "CC BY-SA 3.0", sa("3.0")),
};
export function dishPhoto(title: string) { return Object.prototype.hasOwnProperty.call(dishes,title) ? dishes[title] : undefined; }
// Fixed photo metadata was checked against the respective Commons file pages.
const stayPhotos = Object.fromEntries(stayReferences.filter(r=>r.photo).map(r=>{
  const p=r.photo!;
  const original=commonsPhoto(p.file,p.author,"CC BY-SA "+p.licenseVersion,sa(p.licenseVersion));
  return [r.id,{...original,url:"/accommodation/"+r.id+".jpg",fallbackUrl:p.thumb,caption:"Property exterior / archival photograph ("+p.year+", resized for web)",verificationUrl:r.url}];
}));
export function referencePhoto(id: string) { return Object.prototype.hasOwnProperty.call(reference, id) ? reference[id] : Object.prototype.hasOwnProperty.call(stayPhotos,id)?stayPhotos[id]:undefined; }

export function nearbyReferencePhoto(name: string, lat?: number, lng?: number) {
  if (lat === undefined || lng === undefined) return undefined;
  const match = referenceAttractions(lat,lng)?.data.find(place => place.name.toLowerCase() === name.toLowerCase() && distanceKm(lat,lng,place.lat,place.lng) <= 0.5);
  return match ? referencePhoto(match.id) : undefined;
}

type Metadata = Record<string, { value?: string }>;
type Point = { lat: number; lon: number };
type ImageInfo = { thumburl?: string; descriptionurl?: string; mime?: string; extmetadata?: Metadata };
type WikiPage = { title?: string; pageimage?: string; coordinates?: Point[]; imageinfo?: ImageInfo[] };
type PhotoInput = { title: string; pageId?: number | undefined; lat?: number | undefined; lng?: number | undefined; dish?: boolean | undefined; excludeUrl?: string | undefined; refresh?: boolean | undefined };
const wikipedia = "https://en.wikipedia.org";
const headers = { Accept: "application/json", "User-Agent": "Kagah-Travel-Portfolio/1.0 (https://github.com/SowmyaPinninti/kagah)" };
const imageParams = { iiprop: "url|mime|extmetadata", iiurlwidth: "640", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|Attribution|DateTimeOriginal" };
async function query(host: string, params: Record<string, string>): Promise<WikiPage[]> {
  const url = host + "/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params });
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
    if (!response.ok) return [];
    const json = await response.json() as { query?: { pages?: WikiPage[] } };
    return Array.isArray(json.query?.pages) ? json.query.pages : [];
  } catch { return []; }
}
function plain(value: string) { return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim().slice(0, 300); }
function safeHttps(value: string, hosts: string[]) {
  try { const url = new URL(value); return url.protocol === "https:" && hosts.includes(url.hostname) && !url.username && !url.password; } catch { return false; }
}
function normalize(value: string) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function locationMatches(input: PhotoInput, point: Point | undefined, maxKm: number) {
  return !!point && input.lat !== undefined && input.lng !== undefined &&
    Number.isFinite(point.lat) && Number.isFinite(point.lon) &&
    Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180 &&
    distanceKm(input.lat, input.lng, point.lat, point.lon) <= maxKm;
}
function titleMatches(title: string, name: string) {
  const clean = normalize(title.replace(/^File:/i, "").replace(/\.(?:jpe?g|png|webp)$/i, ""));
  const target = normalize(name);
  return target.split(" ").length >= 2 && (clean === target || clean.startsWith(target + " ")) &&
    !/\b(?:logo|menu|poster|map|icon|diagram|screenshot)\b/.test(clean);
}
function photoFromInfo(info: ImageInfo | undefined, input: PhotoInput, caption?: string, verificationUrl?: string): PlacePhoto | null {
  const meta = info?.extmetadata;
  const license = meta?.["LicenseShortName"]?.value ?? "", licenseUrl = meta?.["LicenseUrl"]?.value ?? "";
  const author = plain(meta?.["Attribution"]?.value || meta?.["Artist"]?.value || "");
  if (!info?.thumburl || !info.descriptionurl || !author || !/^(CC BY(-SA)?\s|CC0|Public domain)/i.test(license) ||
      (info.mime && !/^image\/(jpeg|png|webp)$/i.test(info.mime)) ||
      !safeHttps(info.thumburl, ["upload.wikimedia.org", "thumb.wikimedia.org"]) ||
      !safeHttps(info.descriptionurl, ["commons.wikimedia.org"]) ||
      !safeHttps(licenseUrl, ["creativecommons.org", "www.creativecommons.org"]) ||
      info.thumburl === input.excludeUrl) return null;
  const date = meta?.["DateTimeOriginal"]?.value?.match(/^(\d{4})[-:]/)?.[1];
  const label = [caption, date ? "Photo taken in " + date : undefined].filter(Boolean).join(" · ");
  return { url: info.thumburl, source: info.descriptionurl, author, license, licenseUrl, ...(label ? {caption:label} : {}), ...(verificationUrl ? {verificationUrl} : {}) };
}
async function articlePhoto(page: WikiPage | undefined, input: PhotoInput, caption?: string, verificationUrl?: string) {
  if (!page?.pageimage || (!input.dish && !locationMatches(input, page.coordinates?.[0], caption ? 0.15 : 0.5))) return null;
  const files = await query(commons, { titles: "File:" + page.pageimage, prop: "imageinfo", ...imageParams });
  return photoFromInfo(files[0]?.imageinfo?.[0], input, caption, verificationUrl);
}
const articleParams = { prop: "pageimages|coordinates", piprop: "name", pilicense: "free", redirects: "1" };
// A known renamed building is only used if its identity AND coordinates match.
// The restaurant confirms this is the former Stockport Pyramid building.
const buildingAliases = [
  { name: "Royal Nawaab Pyramid", lat: 53.40806, lng: -2.17543, title: "Stockport Pyramid",
    caption: "Stockport Pyramid building — archival exterior, not current restaurant interior",
    verificationUrl: "https://royalnawaab.com/pyramid/contact-us/" },
];
async function lookupPhoto(input: PhotoInput): Promise<PlacePhoto | null> {
  if (!input.dish && (input.lat === undefined || input.lng === undefined || !Number.isFinite(input.lat) || !Number.isFinite(input.lng))) return null;
  const exact = await query(wikipedia, { ...articleParams, ...(input.pageId ? { pageids: String(input.pageId) } : { titles: input.title }) });
  const initial = await articlePhoto(exact[0], input);
  if (initial || input.dish) return initial;

  const alias = buildingAliases.find(a => normalize(a.name) === normalize(input.title) && locationMatches(input, {lat:a.lat,lon:a.lng}, 0.15));
  if (alias) {
    const pages = await query(wikipedia, { ...articleParams, titles: alias.title });
    const photo = await articlePhoto(pages[0], input, alias.caption, alias.verificationUrl);
    if (photo) return photo;
  }
  const normalized = normalize(input.title);
  if (normalized.split(" ").length < 2 || normalized.length < 6) return null;
  // Search by actual name, never by a nearby generic restaurant or cuisine.
  const search = '"' + input.title.replace(/"/g, "") + '"';
  const [articles, files] = await Promise.all([
    query(wikipedia, { ...articleParams, generator:"search", gsrsearch:search, gsrnamespace:"0", gsrlimit:"5" }),
    query(commons, { generator:"search", gsrsearch:search, gsrnamespace:"6", gsrlimit:"8", prop:"coordinates|imageinfo", ...imageParams }),
  ]);
  const article = articles.find(p => p.title && titleMatches(p.title,input.title) && locationMatches(input,p.coordinates?.[0],0.15) && p.pageimage);
  if (article) {
    const photo = await articlePhoto(article,input,"Location-matched venue photograph");
    if (photo) return photo;
  }
  for (const file of files) {
    // A Commons name match alone is insufficient: require geotag and valid photo licence.
    if (!file.title || !titleMatches(file.title,input.title) || !locationMatches(input,file.coordinates?.[0],0.15)) continue;
    const info = file.imageinfo?.[0];
    if (!info?.mime || !/^image\/(jpeg|png|webp)$/i.test(info.mime)) continue;
    const photo = photoFromInfo(info,input,"Location-matched venue photograph");
    if (photo) return photo;
  }
  return null;
}
const cache = new Map<string, { expires: number; photo: PlacePhoto | null }>();
const pending = new Map<string, Promise<PlacePhoto | null>>();
/** Use geographically verified, appropriately licensed photos only; cache misses briefly as well. */
export async function findPlacePhoto(input: PhotoInput): Promise<PlacePhoto | null> {
  const key = JSON.stringify({ title:input.title, pageId:input.pageId, lat:input.lat, lng:input.lng, dish:input.dish, excludeUrl:input.excludeUrl });
  const cached = cache.get(key);
  if (!input.refresh && cached && cached.expires > Date.now()) return cached.photo;
  const existing = pending.get(key);
  if (existing) return existing;
  const task = lookupPhoto(input);
  pending.set(key,task);
  try {
    const photo = await task;
    if (cache.size >= 250) cache.delete(cache.keys().next().value!);
    cache.set(key, { expires: Date.now() + (photo ? 86400000 : 60000), photo });
    return photo;
  } finally { pending.delete(key); }
}
