import type { Attraction, AttractionCategory, Sourced } from "./types";

// Small, source-linked reference set, not an exhaustive live listing. Coordinates are approximate.
const LANDMARKS: Attraction[] = [
  { id: "ref-shrewsbury-castle", name: "Shrewsbury Castle", category: "heritage", city: "Shrewsbury", lat: 52.71111, lng: -2.74944, detailsUrl: "https://en.wikipedia.org/wiki/Shrewsbury_Castle", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-shrewsbury-abbey", name: "Shrewsbury Abbey", category: "heritage", city: "Shrewsbury", lat: 52.70762, lng: -2.74373, detailsUrl: "https://en.wikipedia.org/wiki/Shrewsbury_Abbey", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-shrewsbury-quarry", name: "The Quarry", category: "nature", city: "Shrewsbury", lat: 52.70694, lng: -2.75921, detailsUrl: "https://park5k.com/parkrun/shrewsbury", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-tower-london", name: "Tower of London", category: "heritage", city: "London", lat: 51.5082, lng: -0.0762, detailsUrl: "https://www.wikidata.org/wiki/Q62378", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-british-museum", name: "British Museum", category: "museums", city: "London", lat: 51.518971, lng: -0.126475, detailsUrl: "https://museweb.dcs.bbk.ac.uk/Museum/mm.domus.SE073", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-westminster-abbey", name: "Westminster Abbey", category: "heritage", city: "London", lat: 51.49937, lng: -0.12846, detailsUrl: "https://www.geonames.org/6618996/westminster-abbey.html", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-edinburgh-castle", name: "Edinburgh Castle", category: "heritage", city: "Edinburgh", lat: 55.948961, lng: -3.201479, detailsUrl: "https://museweb.dcs.bbk.ac.uk/Museum/mm.wiki.472", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-national-museum-scotland", name: "National Museum of Scotland", category: "museums", city: "Edinburgh", lat: 55.946986, lng: -3.189184, detailsUrl: "https://museweb.dcs.bbk.ac.uk/Museum/mm.domus.SC277", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-ashmolean", name: "Ashmolean Museum", category: "museums", city: "Oxford", lat: 51.7554, lng: -1.26, detailsUrl: "https://en.wikipedia.org/wiki/Ashmolean_Museum", blurb: "Reference landmark. Check visitor access and opening hours." },
  { id: "ref-history-science-oxford", name: "History of Science Museum", category: "museums", city: "Oxford", lat: 51.75443, lng: -1.25519, detailsUrl: "https://en.wikipedia.org/wiki/History_of_Science_Museum%2C_Oxford", blurb: "Reference landmark. Check visitor access and opening hours." },
];

export function distanceKm(lat: number, lng: number, toLat: number, toLng: number) {
  const radians = Math.PI / 180;
  const a = Math.sin((toLat - lat) * radians / 2) ** 2 +
    Math.cos(lat * radians) * Math.cos(toLat * radians) * Math.sin((toLng - lng) * radians / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
}

export function referenceAttractions(lat: number, lng: number, categories: AttractionCategory[] = [], radiusKm = 5): Sourced<Attraction[]> | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const data = LANDMARKS.filter(a => (!categories.length || categories.includes(a.category)) && distanceKm(lat, lng, a.lat, a.lng) <= radiusKm)
    .sort((a, b) => distanceKm(lat, lng, a.lat, a.lng) - distanceKm(lat, lng, b.lat, b.lng));
  return data.length ? { source: "reference", provider: "Source-linked reference landmarks (not live)", data } : null;
}
