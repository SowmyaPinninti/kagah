import { distanceKm, referenceAttractions } from "./attraction-reference";

export interface PlacePhoto { url: string; source: string; author: string; license: string; licenseUrl: string }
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
export function referencePhoto(id: string) { return Object.prototype.hasOwnProperty.call(reference, id) ? reference[id] : undefined; }

export function nearbyReferencePhoto(name: string, lat?: number, lng?: number) {
  if (lat === undefined || lng === undefined) return undefined;
  const match = referenceAttractions(lat,lng)?.data.find(place => place.name.toLowerCase() === name.toLowerCase() && distanceKm(lat,lng,place.lat,place.lng) <= 0.5);
  return match ? referencePhoto(match.id) : undefined;
}

type Metadata = Record<string, { value?: string }>;
type WikiPage = { pageimage?: string; coordinates?: { lat: number; lon: number }[]; imageinfo?: { thumburl?: string; descriptionurl?: string; extmetadata?: Metadata }[] };
const headers = { Accept: "application/json", "User-Agent": "Kagah-Travel-Portfolio/1.0 (https://github.com/SowmyaPinninti/kagah)" };
async function query(host: string, params: Record<string, string>): Promise<WikiPage[]> {
  const url = host + "/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", ...params });
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(3500) });
  if (!response.ok) return [];
  const json = await response.json() as { query?: { pages?: WikiPage[] } };
  return json.query?.pages ?? [];
}
function plain(value: string) { return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim().slice(0, 300); }
function safeHttps(value: string, hosts: string[]) {
  try { const url = new URL(value); return url.protocol === "https:" && hosts.includes(url.hostname); } catch { return false; }
}
const cache = new Map<string, { expires: number; photo: PlacePhoto | null }>();
/** Match article location before using a real place photo. Dish illustrations intentionally have no coordinates. */
export async function findPlacePhoto(input: { title: string; pageId?: number | undefined; lat?: number | undefined; lng?: number | undefined; dish?: boolean | undefined }): Promise<PlacePhoto | null> {
  const key = JSON.stringify(input);
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) return cached.photo;
  let photo: PlacePhoto | null = null;
  try {
    const pages = await query("https://en.wikipedia.org", { prop: "pageimages|coordinates", piprop: "name", pilicense: "free", redirects: "1",
      ...(input.pageId ? { pageids: String(input.pageId) } : { titles: input.title }) });
    const page = pages[0];
    const point = page?.coordinates?.[0];
    if (!input.dish && (!point || input.lat === undefined || input.lng === undefined || distanceKm(input.lat, input.lng, point.lat, point.lon) > 0.5)) return null;
    if (!page?.pageimage) return null;
    const files = await query(commons, { titles: "File:" + page.pageimage, prop: "imageinfo", iiprop: "url|extmetadata", iiurlwidth: "640", iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|Attribution" });
    const info = files[0]?.imageinfo?.[0], meta = info?.extmetadata;
    const license = meta?.["LicenseShortName"]?.value ?? "", licenseUrl = meta?.["LicenseUrl"]?.value ?? "";
    const author = plain(meta?.["Attribution"]?.value || meta?.["Artist"]?.value || "");
    if (info?.thumburl && info.descriptionurl && author && /^(CC BY(-SA)?\s|CC0|Public domain)/i.test(license) &&
        safeHttps(info.thumburl, ["upload.wikimedia.org"]) && safeHttps(info.descriptionurl, ["commons.wikimedia.org"]) &&
        safeHttps(licenseUrl, ["creativecommons.org", "www.creativecommons.org"])) {
      photo = { url: info.thumburl, source: info.descriptionurl, author, license, licenseUrl };
    }
  } catch { /* no image is preferable to a mismatched or unlicensed photo */ }
  if (cache.size >= 250) cache.delete(cache.keys().next().value!);
  cache.set(key, { expires: Date.now() + (photo ? 86400000 : 60000), photo });
  return photo;
}
