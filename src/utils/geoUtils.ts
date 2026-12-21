import { distance, point, bearing } from '@turf/turf';

/**
 * Calculates the distance between two coordinates and returns a human-readable string.
 * @param myLon Current longitude
 * @param myLat Current latitude
 * @param targetLon Target longitude
 * @param targetLat Target latitude
 * @returns Formatted distance string (e.g., "450 m" or "1.2 km")
 */
export function calculateDistanceString(
  myLon: number | undefined | null,
  myLat: number | undefined | null,
  targetLon: number | undefined | null,
  targetLat: number | undefined | null
): string {
  if (
    myLon === undefined || myLon === null ||
    myLat === undefined || myLat === null ||
    targetLon === undefined || targetLon === null ||
    targetLat === undefined || targetLat === null
  ) {
    return '--';
  }

  const from = point([myLon, myLat]);
  const to = point([targetLon, targetLat]);

  const distKm = distance(from, to, { units: 'kilometers' });

  if (distKm < 1) {
    return `${Math.round(distKm * 1000)} m`;
  }
  return `${distKm.toFixed(1)} km`;
}

/**
 * Calculates the bearing angle from a start coordinate to a destination coordinate.
 * @returns Bearing in degrees (-180 to 180)
 */
export function calculateBearing(
  startLon: number,
  startLat: number,
  endLon: number,
  endLat: number
): number {
  return bearing(point([startLon, startLat]), point([endLon, endLat]));
}
