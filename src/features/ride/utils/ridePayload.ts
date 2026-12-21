export function normalizeRouteGeoJSON(geometryString: string | null | undefined): any | null {
  if (!geometryString) return null;
  try {
    const parsed = JSON.parse(geometryString);
    if (parsed.type === 'FeatureCollection' && parsed.features?.[0]) {
      return parsed.features[0];
    }
    if (parsed.type === 'Feature') {
      return parsed;
    }
    if (parsed.type === 'LineString') {
      return { type: 'Feature', geometry: parsed, properties: {} };
    }
    return parsed;
  } catch (e) {
    console.error('[normalizeRouteGeoJSON] Failed to parse geometry:', e);
    return null;
  }
}

export function hydrateRideFromPayload(rideContext: any, payload: any) {
  if (!payload) return;

  rideContext.setCurrentRide({
    id: payload.id,
    name: payload.name,
    inviteCode: payload.inviteCode,
    speedLimit: payload.speedLimit,
    leaderId: payload.leaderId,
    status: payload.status,
  });

  if (payload.startCoordinates) {
    rideContext.setStartCoords(payload.startCoordinates);
  }
  if (payload.endCoordinates) {
    rideContext.setEndCoords(payload.endCoordinates);
  }
  if (payload.routeGeometry) {
    rideContext.setRouteGeoJSON(normalizeRouteGeoJSON(payload.routeGeometry));
  }
}
