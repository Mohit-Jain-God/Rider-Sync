import * as Location from 'expo-location';
import { useEffect, useRef, useCallback, useState } from 'react';
import { RiderPositionPayload } from '../../../api/websocket/useRideSocket';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BACKGROUND_LOCATION_TASK } from '../../../tasks/backgroundLocationTask';

// ── Constants ────────────────────────────────────────────────────────────────
const GPS_INTERVAL_MS   = 1000;  // 1 second — tight enough for smooth interpolation
const GPS_DISTANCE_M    = 2;     // Only publish if moved ≥ 2m — reduces stationary spam
const MAX_ACCURACY_M    = 100;   // 100m — matches backend filter (50m) with small real-world buffer
const MS_PER_S          = 1000;

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Owns the entire GPS lifecycle for a rider:
 *   - Requests foreground location permission
 *   - Watches position at BestForNavigation accuracy
 *   - Filters noisy readings (accuracy > 50m)
 *   - Converts m/s → km/h
 *   - Calls publishPosition() with a fully-typed RiderPositionPayload
 *
 * Lifecycle: call startTracking() on mount, stopTracking() on unmount.
 * Returns the current speedKmh for the NavigationHUD.
 *
 * Upstream: expo-location watchPositionAsync
 * Downstream: publishPosition → STOMP /app/ride/{id}/position → LocationController
 */
export function useLocation(params: {
  rideId:           string;
  userId:           string;
  userName:         string;
  isLeader:         boolean;
  isSOS:            boolean;
  publishPosition:  (payload: RiderPositionPayload) => void;
  onSpeedUpdate?:   (speedKmh: number) => void;
  /** Called on every valid GPS fix — use this to drive nav.updatePosition() */
  onLocationUpdate?: (lon: number, lat: number, speedKmh: number) => void;
}) {
  const paramsRef = useRef(params);
  useEffect(() => { paramsRef.current = params; });

  const { rideId, userId, userName, isLeader, isSOS, publishPosition, onSpeedUpdate, onLocationUpdate } = params;
  const [currentPosition, setCurrentPosition] = useState<[number, number] | null>(null);
  const [currentHeading, setCurrentHeading] = useState(0);
  const headingEmaRef = useRef<number | null>(null);

  // Stable ref to publishPosition so useEffect deps don't thrash
  const publishRef = useRef(publishPosition);
  useEffect(() => { publishRef.current = publishPosition; });

  const subRef = useRef<Location.LocationSubscription | null>(null);
  const isTrackingRef = useRef(false);

  const startTracking = useCallback(async (): Promise<void> => {
    if (isTrackingRef.current) return; // Guard against double-start

    const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
    if (fgStatus !== 'granted') {
      console.warn('[GPS] Foreground location permission denied');
      return;
    }

    // Attempt Background permissions
    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    if (bgStatus === 'granted') {
      try {
        await AsyncStorage.multiSet([
          ['activeRideId', rideId],
          ['userId', userId],
          ['userName', userName],
          ['isLeader', String(isLeader)],
        ]);
        
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.High, // Do not use "Highest" (kills battery)
          timeInterval: 3000, // Or at least every 3 seconds
          distanceInterval: 10, // Only send an update if they moved 10 meters
          showsBackgroundLocationIndicator: true,
          foregroundService: {
            notificationTitle: "RideSync Active",
            notificationBody: "Tracking your ride live.",
            notificationColor: "#FF8C00",
          }
        });
      } catch (e) {
        console.warn('[GPS] Failed to start background location (this is safe to ignore during development)', e);
      }
    } else {
      console.warn('[GPS] Background location denied. App will not track when screen is off.');
    }

    isTrackingRef.current = true;

    subRef.current = await Location.watchPositionAsync(
      {
        // FIX: BestForNavigation resolves to 0ms interval on Android, flooding
        // the JS thread. High accuracy is sufficient and stays at the declared interval.
        accuracy:         Location.Accuracy.High,
        timeInterval:     2000,   // 2 s — was 1 s, reduces publish rate by 50%
        distanceInterval: GPS_DISTANCE_M,
      },
      (location) => {
        const { latitude, longitude, speed, heading, accuracy, altitude } = location.coords;

        // ── Accuracy gate ──────────────────────────────────────────────
        const accuracyMetres = accuracy ?? 999;
        console.log(`[GPS DEBUG] Lat: ${latitude}, Lng: ${longitude}, Acc: ${accuracyMetres}m`);
        
        if (accuracyMetres > MAX_ACCURACY_M) {
          console.log(`[GPS DEBUG] Discarded! Accuracy ${accuracyMetres}m > ${MAX_ACCURACY_M}m`);
          return;
        }

        // ── Speed conversion: expo-location returns m/s ────────────────
        const speedKmh =
          speed != null && speed >= 0
            ? Math.round(speed * 3.6 * 10) / 10   // 1 decimal place
            : 0;

        // ── Bearing: expo-location returns heading in degrees (0–360) ──
        // heading returns -1 if unavailable — treat as 0 (North)
        const rawHeading = heading != null && heading >= 0 ? heading : 0;

        let newHeading = rawHeading;
        if (headingEmaRef.current !== null) {
          let diff = rawHeading - headingEmaRef.current;
          // Normalize difference to [-180, 180]
          diff = ((diff + 180) % 360) - 180;
          if (diff < -180) diff += 360; // Handle JS negative modulo safely
          
          // EMA with alpha = 0.3 (30% new, 70% old)
          newHeading = headingEmaRef.current + diff * 0.3;
          newHeading = (newHeading + 360) % 360;
        }
        headingEmaRef.current = newHeading;
        const bearingDegrees = Math.round(newHeading * 10) / 10;

        onSpeedUpdate?.(speedKmh);
        // Feed raw coordinates to the navigation step tracker
        onLocationUpdate?.(longitude, latitude, speedKmh);
        setCurrentPosition([longitude, latitude]);
        setCurrentHeading(bearingDegrees);

        // FIX: Guard against empty rideId — sending to /app/ride//position
        // causes a native STOMP crash on Android.
        const currentParams = paramsRef.current;
        if (!currentParams.rideId || currentParams.rideId.trim() === '') {
          console.warn('[GPS] Skipping publish: rideId not yet set');
          return;
        }

        publishRef.current({
          userId: currentParams.userId,
          userName: currentParams.userName,
          latitude,
          longitude,
          speedKmh,
          bearingDegrees,
          accuracyMetres,
          altitudeM:  altitude ?? 0,
          isLeader: currentParams.isLeader,
          isSOS: currentParams.isSOS,
          ts: Date.now(),
        });
      }
    );
  }, []);

  const stopTracking = useCallback((): void => {
    subRef.current?.remove();
    subRef.current     = null;
    isTrackingRef.current = false;

    Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).then(hasStarted => {
      if (hasStarted) {
        Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK).catch(() => {
          // Silently swallow TaskNotFound exceptions
        });
      }
    }).catch(() => {});
    
    AsyncStorage.multiRemove(['activeRideId', 'userId', 'userName', 'isLeader']).catch(() => {});
  }, []);

  // Auto-cleanup on unmount
  useEffect(() => () => stopTracking(), [stopTracking]);

  return { startTracking, stopTracking, currentPosition, currentHeading };
}
