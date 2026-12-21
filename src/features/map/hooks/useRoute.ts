import { useState, useCallback, useRef } from 'react';

// ── Constants ────────────────────────────────────────────────────────────────
// Token is set globally by MapboxConfig.ts — NOT re-passed here
import { getPublicMapboxToken } from '../../../utils/MapboxConfig';
const MAPBOX_TOKEN = getPublicMapboxToken();

// ── Types ────────────────────────────────────────────────────────────────────

export interface VoiceInstruction {
  distanceAlongGeometry: number;  // metres from start of step
  announcement:          string;
}

export interface NavStep {
  instruction:       string;       // Human-readable: "Turn right onto MG Road"
  distanceMetres:    number;
  durationSeconds:   number;
  maneuverType:      string;       // 'turn' | 'merge' | 'fork' | 'arrive' | 'depart'
  maneuverModifier:  string;       // 'left' | 'right' | 'straight' | 'uturn'
  bearingAfter:      number;       // Heading the rider should be on after maneuver
  voiceInstructions: VoiceInstruction[];
  // Maneuver point coordinate for step-advance detection
  maneuverCoord:     [number, number]; // [lng, lat]
}

export interface RouteData {
  geometry:        GeoJSON.LineString;
  steps:           NavStep[];
  distanceMetres:  number;
  durationSeconds: number;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Fetches a route from Mapbox Directions API with full step + voice instruction data.
 *
 * Pipeline:
 *   MapScreen (origin + destination coords) → fetchRoute() → [THIS HOOK]
 *   → RouteData → useNavigation (step tracking) + MapScreen (route line render)
 *
 * On fetch failure: returns the last successful route from lastRouteRef
 * (avoids blank screen mid-ride when data is spotty).
 */
export function useRoute() {
  const [route, setRoute]     = useState<RouteData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  // Fallback cache — last known good route persists across re-fetches
  const lastRouteRef = useRef<RouteData | null>(null);

  const fetchRoute = useCallback(async (
    origin:      [number, number],          // [lng, lat]
    destination: [number, number],          // [lng, lat]
    waypoints:   [number, number][] = [],   // intermediate stops
  ): Promise<RouteData | null> => {
    setLoading(true);
    setError(null);

    try {
      // Build coordinate string: origin → waypoints → destination
      const allPoints = [origin, ...waypoints, destination];
      const coordStr  = allPoints.map(([lng, lat]) => `${lng},${lat}`).join(';');

      const url =
        `https://api.mapbox.com/directions/v5/mapbox/driving-traffic/${coordStr}` +
        `?geometries=geojson` +
        `&overview=full` +
        `&steps=true` +
        `&voice_instructions=true` +
        `&banner_instructions=true` +
        `&annotations=speed,congestion,duration` +
        `&access_token=${MAPBOX_TOKEN}`;

      const res  = await fetch(url);
      if (!res.ok) throw new Error(`Directions API ${res.status}: ${res.statusText}`);

      const data = await res.json();
      if (!data.routes?.length) throw new Error('No route found between coordinates');

      const r      = data.routes[0];
      // Flatten all leg steps (we support multi-leg routes via waypoints)
      const rawSteps: any[] = r.legs.flatMap((leg: any) => leg.steps);

      const steps: NavStep[] = rawSteps.map((s: any) => ({
        instruction:      s.maneuver.instruction,
        distanceMetres:   s.distance,
        durationSeconds:  s.duration,
        maneuverType:     s.maneuver.type        ?? 'turn',
        maneuverModifier: s.maneuver.modifier    ?? 'straight',
        bearingAfter:     s.maneuver.bearing_after ?? 0,
        maneuverCoord:    s.maneuver.location    as [number, number],
        voiceInstructions: (s.voiceInstructions ?? []).map((vi: any) => ({
          distanceAlongGeometry: vi.distanceAlongGeometry,
          announcement:          vi.announcement,
        })),
      }));

      const result: RouteData = {
        geometry:        r.geometry,
        steps,
        distanceMetres:  r.distance,
        durationSeconds: r.duration,
      };

      lastRouteRef.current = result;
      setRoute(result);
      return result;

    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[useRoute] Fetch failed:', message);
      setError(message);

      // Return cached route so navigation continues during a network blip
      if (lastRouteRef.current) {
        console.warn('[useRoute] Using cached route as fallback');
        return lastRouteRef.current;
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearRoute = useCallback((): void => {
    setRoute(null);
    setError(null);
    lastRouteRef.current = null;
  }, []);

  return { route, loading, error, fetchRoute, clearRoute };
}
