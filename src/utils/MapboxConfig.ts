import MapboxGL from '@rnmapbox/maps';

export function getPublicMapboxToken(): string {
  const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN?.trim();
  if (!token || !token.startsWith('pk.')) {
    throw new Error('Configure a restricted public Mapbox token in EXPO_PUBLIC_MAPBOX_TOKEN.');
  }
  return token;
}

MapboxGL.setAccessToken(getPublicMapboxToken());
export default MapboxGL;
