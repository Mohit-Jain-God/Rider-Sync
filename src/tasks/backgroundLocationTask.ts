import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { getApiBaseUrl } from '../utils/networkConfig';

export const BACKGROUND_LOCATION_TASK = 'background-location-task';

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error('[BG-LOC] Task error:', error);
    return;
  }
  if (data) {
    const { locations } = data as any;
    if (locations && locations.length > 0) {
      const location = locations[0];
      const { latitude, longitude, speed, heading, accuracy, altitude } = location.coords;

      // ── ACCURACY FILTER (Client-Side) ──
      // Drop points with accuracy > 30 meters to prevent teleporting
      if (accuracy != null && accuracy > 30) {
        console.log(`[BG-LOC] Dropped point due to low accuracy (${accuracy}m > 30m)`);
        return;
      }

      try {
        const rideId = await AsyncStorage.getItem('activeRideId');
        const userId = await AsyncStorage.getItem('userId');
        
        if (!rideId || !userId) {
          await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
          return;
        }

        const userName = await AsyncStorage.getItem('userName') || 'Background Rider';
        const isLeader = await AsyncStorage.getItem('isLeader') === 'true';
        const token = await SecureStore.getItemAsync('access_token');

        if (!token) return;
        const queueKey = `offline_location_queue:${userId}:${rideId}`;
        const payload = {
          userId,
          userName,
          latitude,
          longitude,
          speedKmh: speed != null && speed >= 0 ? Math.round(speed * 3.6 * 10) / 10 : 0,
          bearingDegrees: heading != null && heading >= 0 ? Math.round(heading * 10) / 10 : 0,
          accuracyMetres: accuracy ?? 999,
          altitudeM: altitude ?? 0,
          isLeader,
          isSOS: false,
          ts: Date.now()
        };

        const baseUrl = getApiBaseUrl();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }
        
        try {
          const response = await fetch(`${baseUrl}/rides/${rideId}/location`, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload)
          });
          
          if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
          
          // If successful, attempt to send any queued offline points
          const queueJson = await AsyncStorage.getItem(queueKey);
          if (queueJson) {
            const queue = JSON.parse(queueJson);
            if (queue.length > 0) {
              const batchResponse = await fetch(`${baseUrl}/rides/${rideId}/locations/batch`, {
                method: 'POST',
                headers,
                body: JSON.stringify(queue)
              });
              if (batchResponse.ok) await AsyncStorage.removeItem(queueKey);
            }
          }
        } catch (fetchErr) {
          console.warn('[BG-LOC] Network request failed, queuing point offline', fetchErr);
          // ── OFFLINE QUEUE ──
          const queueJson = await AsyncStorage.getItem(queueKey);
          const queue = queueJson ? JSON.parse(queueJson) : [];
          queue.push(payload);
          await AsyncStorage.setItem(queueKey, JSON.stringify(queue.slice(-100)));
        }

      } catch (err) {
        console.error('[BG-LOC] Failed to process background location', err);
      }
    }
  }
});
