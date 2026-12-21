import { useState, useCallback, useRef, useEffect } from 'react';
import * as turf from '@turf/turf';
import * as Speech from 'expo-speech';
import { NavStep, RouteData } from './useRoute';

// ── Constants ────────────────────────────────────────────────────────────────
const REROUTE_THRESHOLD_M  = 50;   // Declare off-route if > 50m from route line
const STEP_ADVANCE_M       = 20;   // Advance to next step when within 20m of maneuver
const REROUTE_DEBOUNCE_MS  = 3000; // 3s of sustained off-route before flagging

// ── Types ────────────────────────────────────────────────────────────────────

export interface NavigationState {
  isNavigating:         boolean;
  currentStep:          NavStep | null;
  currentStepIndex:     number;
  distanceToManeuver:   number; // metres
  etaSeconds:           number;
  isOffRoute:           boolean;
  startNavigation:      () => void;
  stopNavigation:       () => void;
  updatePosition:       (lon: number, lat: number) => void;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Step-tracking + voice navigation engine.
 *
 * Pipeline:
 *   useRoute (RouteData) → [THIS HOOK] → NavigationState → NavigationHUD
 *
 * Key behaviours:
 *   - Off-route detection via Turf.nearestPointOnLine (not step endpoints)
 *   - 3s debounce before declaring off-route (prevents GPS bounce false alarms)
 *   - Voice via expo-speech: Speech.stop() before each new instruction
 *   - Step advance: within 20m of maneuver point → move to next step
 *   - ETA: sum of remaining step durations
 */
export function useNavigation(route: RouteData | null): NavigationState {
  const [isNavigating,       setIsNavigating]       = useState(false);
  const [currentStepIndex,   setCurrentStepIndex]   = useState(0);
  const [distanceToManeuver, setDistanceToManeuver] = useState(0);
  const [etaSeconds,         setEtaSeconds]         = useState(0);
  const [isOffRoute,         setIsOffRoute]          = useState(false);

  // Refs — do not cause re-renders
  const routeLineRef      = useRef<GeoJSON.Feature<GeoJSON.LineString> | null>(null);
  const lastSpokenRef     = useRef<string>('');
  const offRouteTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stepIndexRef      = useRef<number>(0);         // Sync with state for callbacks
  const distToManeuverRef = useRef<number>(0);

  // Keep stepIndexRef in sync
  useEffect(() => { stepIndexRef.current = currentStepIndex; }, [currentStepIndex]);
  useEffect(() => { distToManeuverRef.current = distanceToManeuver; }, [distanceToManeuver]);

  // ── START NAVIGATION ───────────────────────────────────────────────────
  const startNavigation = useCallback((): void => {
    if (!route) {
      console.warn('[NAV] Cannot start — no route loaded');
      return;
    }

    // Pre-build Turf line for nearest-point lookups (expensive once, free every tick)
    routeLineRef.current = turf.lineString(
      route.geometry.coordinates as [number, number][]
    );

    setCurrentStepIndex(0);
    setIsNavigating(true);
    setIsOffRoute(false);

    // Speak first instruction immediately
    if (route.steps[0]) {
      speakInstruction(route.steps[0].instruction);
    }
  }, [route]);

  // ── STOP NAVIGATION ────────────────────────────────────────────────────
  const stopNavigation = useCallback((): void => {
    setIsNavigating(false);
    setIsOffRoute(false);
    if (offRouteTimerRef.current) clearTimeout(offRouteTimerRef.current);
    Speech.stop();
  }, []);

  // Cleanup on unmount
  useEffect(() => () => {
    if (offRouteTimerRef.current) clearTimeout(offRouteTimerRef.current);
    Speech.stop();
  }, []);

  // ── CALLED ON EVERY GPS UPDATE ─────────────────────────────────────────
  const updatePosition = useCallback((lon: number, lat: number): void => {
    if (!route || !isNavigating || !routeLineRef.current) return;

    const steps     = route.steps;
    const stepIdx   = stepIndexRef.current;
    const curStep   = steps[stepIdx];
    if (!curStep) return;

    const currentPt = turf.point([lon, lat]);

    // ── STEP ADVANCE: distance to next maneuver point ─────────────────
    // We use the explicit maneuverCoord from the step (not geometry interpolation)
    if (stepIdx < steps.length - 1) {
      const maneuverPt = turf.point(curStep.maneuverCoord);
      const distToManuever = turf.distance(currentPt, maneuverPt, { units: 'meters' });
      setDistanceToManeuver(Math.round(distToManuever));

      if (distToManuever < STEP_ADVANCE_M) {
        const nextIdx = stepIdx + 1;
        setCurrentStepIndex(nextIdx);
        stepIndexRef.current = nextIdx;
        if (steps[nextIdx]) {
          speakInstruction(steps[nextIdx].instruction);
          lastSpokenRef.current = '';  // Reset so voice instructions re-trigger
        }
      }
    } else {
      // On the final step — check for arrival
      const finalStep = steps[steps.length - 1];
      const distToEnd = turf.distance(
        currentPt, turf.point(finalStep.maneuverCoord), { units: 'meters' }
      );
      setDistanceToManeuver(Math.round(distToEnd));
    }

    // ── VOICE INSTRUCTIONS: distance-triggered announcements ──────────
    curStep.voiceInstructions.forEach((vi) => {
      const dist = distToManeuverRef.current;
      if (dist <= vi.distanceAlongGeometry && lastSpokenRef.current !== vi.announcement) {
        lastSpokenRef.current = vi.announcement;
        speakInstruction(vi.announcement);
      }
    });

    // ── OFF-ROUTE: Turf nearest point on full route geometry ──────────
    const nearestPt = turf.nearestPointOnLine(routeLineRef.current, currentPt);
    const distFromRoute = turf.distance(currentPt, nearestPt, { units: 'meters' });

    if (distFromRoute > REROUTE_THRESHOLD_M) {
      // Start debounce timer — only declare off-route after sustained deviation
      if (!offRouteTimerRef.current) {
        offRouteTimerRef.current = setTimeout(() => {
          setIsOffRoute(true);
          offRouteTimerRef.current = null;
        }, REROUTE_DEBOUNCE_MS);
      }
    } else {
      // Back on route — cancel any pending off-route declaration
      if (offRouteTimerRef.current) {
        clearTimeout(offRouteTimerRef.current);
        offRouteTimerRef.current = null;
      }
      setIsOffRoute(false);
    }

    // ── ETA: Sum remaining step durations ─────────────────────────────
    const remainingEta = steps
      .slice(stepIndexRef.current)
      .reduce((sum, s) => sum + s.durationSeconds, 0);
    setEtaSeconds(Math.round(remainingEta));

  }, [route, isNavigating]);

  const currentStep = route?.steps[currentStepIndex] ?? null;

  return {
    isNavigating,
    currentStep,
    currentStepIndex,
    distanceToManeuver,
    etaSeconds,
    isOffRoute,
    startNavigation,
    stopNavigation,
    updatePosition,
  };
}

// ── Voice helper ──────────────────────────────────────────────────────────────

function speakInstruction(text: string): void {
  try {
    Speech.stop(); // Never double-speak — cancel any in-progress instruction
    Speech.speak(text, {
      language: 'en-IN',  // Indian English accent for Indian roads
      rate:     0.9,
      pitch:    1.0,
    });
  } catch (err) {
    // expo-speech unavailable on some Android versions — degrade to text-only HUD
    console.warn('[NAV] expo-speech failed, text-only mode:', err);
  }
}
