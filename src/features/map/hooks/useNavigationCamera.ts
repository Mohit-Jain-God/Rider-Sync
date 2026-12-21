import { useRef, useCallback } from 'react';
import MapboxGL from '../../../utils/MapboxConfig';

// ── Types ────────────────────────────────────────────────────────────────────
export type CameraMode = 'navigation' | 'overview' | 'free';

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Manages Mapbox camera transitions between three modes:
 *
 *   navigation — immersive 3D follow, course-locked, zoomed for route ahead
 *   overview   — fitBounds on all riders + route coords
 *   free       — user has panned manually; recenter button re-engages follow
 *
 * All methods expose a stable cameraRef that is forwarded to
 * the <Mapbox.Camera ref={cameraRef} /> declarative component in MapScreen.
 *
 * Pipeline: MapScreen (isNavigating state) → [THIS HOOK] → Camera component
 */
export function useNavigationCamera() {
  const cameraRef = useRef<MapboxGL.Camera>(null);

  // ── Navigation mode: 3D follow locked to heading ───────────────────
  const enterNavigationMode = useCallback((
    currentLon: number,
    currentLat: number,
    currentHeading: number,
    speedKmh: number = 0,
  ): void => {

    // Speed-adaptive zoom: slow = closer, fast = further back
    const zoomLevel =
      speedKmh < 30 ? 17 :
      speedKmh < 80 ? 16 : 15;

    cameraRef.current?.setCamera({
      centerCoordinate: [currentLon, currentLat],
      heading:           currentHeading,
      pitch:             45,
      zoomLevel,
      padding: {
        paddingBottom: 300,
        paddingTop:    0,
        paddingLeft:   0,
        paddingRight:  0,
      },
      animationMode:     'flyTo',
      animationDuration: 1200,
    });
  }, []);

  // ── Overview mode: fitBounds on full route coords ───────────────────
  //
  //   Call with the complete route coordinates array.
  //   Adds generous padding so the route line clears the top banner
  //   (220px) and the bottom NavigationHUD dock (340px).
  //
  const enterOverviewMode = useCallback((
    routeCoords: [number, number][]
  ): void => {

    if (!routeCoords || routeCoords.length === 0) {
      // No coords at all — nothing to frame
      return;
    }

    const lons = routeCoords.map((c) => c[0]);
    const lats = routeCoords.map((c) => c[1]);
    const sw: [number, number] = [Math.min(...lons), Math.min(...lats)];
    const ne: [number, number] = [Math.max(...lons), Math.max(...lats)];

    cameraRef.current?.setCamera({
      bounds: {
        ne,
        sw,
        paddingTop: 120,
        paddingBottom: 200,
        paddingLeft: 40,
        paddingRight: 40,
      },
      animationDuration: 1000,
      animationMode: 'flyTo',
    });
  }, []);

  // ── SOS flyTo: flat 2D context view, zoomed to affected rider ──────
  const flyToSOS = useCallback((lon: number, lat: number): void => {
    cameraRef.current?.setCamera({
      centerCoordinate: [lon, lat],
      animationMode:    'flyTo',
      animationDuration: 800,
      zoomLevel: 16,
      pitch: 0,
    });
  }, []);

  // ── Recenter: snap back to user's position in navigation mode ──────
  const recenterOnUser = useCallback((
    currentLon: number,
    currentLat: number,
    currentHeading: number,
    speedKmh: number = 0
  ): void => {
    enterNavigationMode(currentLon, currentLat, currentHeading, speedKmh);
  }, [enterNavigationMode]);

  return {
    cameraRef,
    enterNavigationMode,
    enterOverviewMode,
    flyToSOS,
    recenterOnUser,
  };
}
