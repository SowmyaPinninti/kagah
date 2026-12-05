/** Google Maps URLs need no API key; the user chooses their origin in Maps. */
export function mapsSearch(query: string) {
  return "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query });
}
export function mapsDirections(destination: string) {
  return "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", destination, dir_action: "navigate" });
}
