/** Google Maps universal URLs work without an API key. */
export function mapsSearch(query: string) {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query.trim());
}
export function mapsDirections(destination: string, origin?: string) {
  // Open the directions screen rather than forcing turn-by-turn navigation.
  // An explicit origin avoids relying on browser geolocation inside a preview.
  return "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(destination.trim()) +
    (origin?.trim() ? "&origin=" + encodeURIComponent(origin.trim()) : "");
}
