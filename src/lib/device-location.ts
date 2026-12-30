/** Only called from a user-initiated button. Keep precise coordinates off the server. */
export async function requestApproximateLocation(): Promise<{ lat: number; lng: number }> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    throw new Error("Location is unavailable in this browser. Search by town or postcode instead.");
  }
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (!Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) {
        reject(new Error("Your location could not be determined. Try a town or postcode."));
        return;
      }
      resolve({ lat: Number(coords.latitude.toFixed(2)), lng: Number(coords.longitude.toFixed(2)) });
    },
    (error) => reject(new Error(error.code === 1
      ? "Location permission was denied. You can still search by town or postcode."
      : "Couldn't determine your location. Try again or search by town or postcode.")),
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 },
  ));
}
