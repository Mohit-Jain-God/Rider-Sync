import { useEffect, useRef, useCallback, useState } from 'react';
import * as turf from '@turf/turf';
import type { RiderPositionMessage } from '../../../api/websocket/useRideSocket';

// ── Constants ────────────────────────────────────────────────────────────────

/**
 * Must match the GPS publish interval in useLocation (GPS_INTERVAL_MS = 1000ms).
 * The interpolation engine stretches each hop across this many ms so the icon
 * moves continuously rather than teleporting at the update rate.
 */
const INTERP_DURATION_MS  = 3000;  // 3s — slight over-shoot to absorb jitter
const STALE_THRESHOLD_MS  = 30000; // Remove riders silent for 30s
const MIN_SEGMENT_KM      = 0.0001; // ~10cm — below this we snap instead of interpolate
const UTURN_BEARING_DELTA = 120;   // Snap immediately if bearing swings > 120°

// ── Types ────────────────────────────────────────────────────────────────────

/**
 * Per-rider interpolation state stored in a Map (ref — never causes re-render).
 * All mutable; updated every animation frame.
 */
interface RiderInterp {
  userId:         string;
  userName:       string;
  speedKmh:       number;
  isLeader:       boolean;
  isSOS:          boolean;
  // Interpolation segment
  fromCoord:      [number, number]; // [lng, lat]
  toCoord:        [number, number];
  fromBearing:    number;           // degrees
  toBearing:      number;
  startTime:      number;           // performance.now() at last update
  duration:       number;           // interpolation window in ms
  // Current rendered state (written every frame)
  currentCoord:   [number, number];
  currentBearing: number;
  // Freeze detection
  zeroSpeedCount: number;           // consecutive frames where speed = 0
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * 60fps interpolation engine for all rider icons on the map.
 *
 * Pipeline position:
 *   useRideSocket → onRiderUpdate() → [THIS HOOK] → featureCollection → RidersLayer
 *
 * Key behaviours:
 *   1. Ease-in-out on each GPS hop (no jarring stops)
 *   2. Bearing wrap-around fix (350°→10° = +20°, not -340°)
 *   3. U-turn snap: if bearing delta > 120°, teleport immediately
 *   4. Stale rider cleanup: any rider silent for 30s is removed
 *   5. Zero-speed freeze: locks icon position when rider is stopped
 *   6. FeatureCollection rebuilt every frame for ShapeSource
 */
export function useRiderInterpolation() {
  // Ref map — mutations here do NOT trigger re-renders (intentional)
  const ridersRef    = useRef<Map<string, RiderInterp>>(new Map());
  const animFrameRef = useRef<number>(0);

  // The only React state — re-renders the ShapeSource every animation frame
  const [featureCollection, setFeatureCollection] =
    useState<GeoJSON.FeatureCollection<GeoJSON.Point>>({
      type: 'FeatureCollection',
      features: [],
    });

  // ── CALLED ON EVERY STOMP MESSAGE ──────────────────────────────────────
  const onRiderUpdate = useCallback((msg: RiderPositionMessage): void => {
    const existing = ridersRef.current.get(msg.userId);
    const newCoord: [number, number] = [msg.longitude, msg.latitude];
    const now = performance.now();

    // ── U-turn detection: snap immediately, no interpolation ──────────
    let shouldSnap = false;
    if (existing) {
      let bearingDelta = msg.bearingDegrees - existing.currentBearing;
      if (bearingDelta > 180)  bearingDelta -= 360;
      if (bearingDelta < -180) bearingDelta += 360;
      if (Math.abs(bearingDelta) > UTURN_BEARING_DELTA) {
        shouldSnap = true;
      }
    }

    ridersRef.current.set(msg.userId, {
      userId:         msg.userId,
      userName:       msg.userName,
      speedKmh:       msg.speedKmh,
      isLeader:       msg.isLeader,
      isSOS:          msg.isSOS,
      fromCoord:      shouldSnap ? newCoord : (existing?.currentCoord ?? newCoord),
      toCoord:        newCoord,
      fromBearing:    shouldSnap ? msg.bearingDegrees : (existing?.currentBearing ?? msg.bearingDegrees),
      toBearing:      msg.bearingDegrees,
      startTime:      now,
      duration:       INTERP_DURATION_MS,
      currentCoord:   shouldSnap ? newCoord : (existing?.currentCoord ?? newCoord),
      currentBearing: shouldSnap ? msg.bearingDegrees : (existing?.currentBearing ?? msg.bearingDegrees),
      zeroSpeedCount: msg.speedKmh === 0 ? (existing?.zeroSpeedCount ?? 0) + 1 : 0,
    });
  }, []);

  // ── 60fps ANIMATION LOOP (throttled to ~15fps on Android) ──────────────
  //
  // FIX: The original loop called setFeatureCollection() every single frame (60/s),
  // causing 60 React re-renders per second from the moment MapScreen mounted.
  // On Android production this is enough to trigger OOM or ANR within seconds.
  //
  // Fix: throttle to 15fps (66ms between frames) and skip setState entirely
  // when there are no riders to move — eliminating idle CPU drain completely.
  //
  const lastFrameTimeRef = useRef<number>(0);

  const animate = useCallback((): void => {
    const now = performance.now();

    // ── 15fps throttle ─────────────────────────────────────────────────
    if (now - lastFrameTimeRef.current < 66) {
      animFrameRef.current = requestAnimationFrame(animate);
      return;
    }
    lastFrameTimeRef.current = now;

    // ── Skip entirely when no riders are active ──────────────────────
    if (ridersRef.current.size === 0) {
      animFrameRef.current = requestAnimationFrame(animate);
      return;
    }

    ridersRef.current.forEach((rider) => {
      // ── Frozen rider: stopped for 2+ updates, lock to destination ──
      if (rider.zeroSpeedCount >= 2) {
        rider.currentCoord   = rider.toCoord;
        rider.currentBearing = rider.toBearing;
        return;
      }

      const elapsed = now - rider.startTime;
      const t       = Math.min(elapsed / rider.duration, 1.0);

      // ── POSITION via Turf.along() ──────────────────────────────────
      if (t < 1.0) {
        const segment = turf.lineString([rider.fromCoord, rider.toCoord]);
        const segLenKm = turf.length(segment, { units: 'kilometers' });

        if (segLenKm > MIN_SEGMENT_KM) {
          // Ease-in-out: smooth acceleration + deceleration
          const eased = t < 0.5
            ? 2 * t * t
            : 1 - Math.pow(-2 * t + 2, 2) / 2;

          const pt = turf.along(segment, segLenKm * eased, { units: 'kilometers' });
          rider.currentCoord = pt.geometry.coordinates as [number, number];
        } else {
          // Segment too short to interpolate — snap
          rider.currentCoord = rider.toCoord;
        }
      } else {
        rider.currentCoord = rider.toCoord;
      }

      // ── BEARING: Shortest angular path, wrap-around safe ──────────
      let bearingDelta = rider.toBearing - rider.fromBearing;
      if (bearingDelta >  180) bearingDelta -= 360;
      if (bearingDelta < -180) bearingDelta += 360;
      rider.currentBearing = rider.fromBearing + bearingDelta * t;
    });

    // ── REBUILD GeoJSON FeatureCollection ─────────────────────────────
    const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
    ridersRef.current.forEach((rider) => {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: rider.currentCoord,
        },
        properties: {
          userId:    rider.userId,
          userName:  rider.userName,
          speedKmh:  Math.round(rider.speedKmh),
          bearing:   rider.currentBearing,
          isLeader:  rider.isLeader,
          isSOS:     rider.isSOS,
        },
      });
    });

    setFeatureCollection({ type: 'FeatureCollection', features });

    animFrameRef.current = requestAnimationFrame(animate);
  }, []);

  // ── START / STOP ANIMATION LOOP ─────────────────────────────────────────
  useEffect(() => {
    animFrameRef.current = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      ridersRef.current.clear();
    };
  }, [animate]);

  // ── STALE RIDER CLEANUP ─────────────────────────────────────────────────
  // Call this on an interval (e.g. every 10s) from MapScreen
  const removeStaleRiders = useCallback((maxAgeMs: number = STALE_THRESHOLD_MS): void => {
    const cutoff = performance.now() - maxAgeMs;
    ridersRef.current.forEach((rider, id) => {
      if (rider.startTime < cutoff) {
        ridersRef.current.delete(id);
      }
    });
  }, []);

  return { onRiderUpdate, featureCollection, removeStaleRiders };
}
