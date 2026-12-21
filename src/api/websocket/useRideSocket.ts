import { useEffect, useRef, useCallback } from 'react';
import { stompClient } from './StompClient';

// ── Types ────────────────────────────────────────────────────────────────────

/** Payload the frontend sends to the backend STOMP endpoint */
export interface RiderPositionPayload {
  userId:          string;
  userName:        string;
  latitude:        number;
  longitude:       number;
  speedKmh:        number;
  bearingDegrees:  number;
  accuracyMetres:  number;
  altitudeM:       number;
  isLeader:        boolean;
  isSOS:           boolean;
  ts:              number; // client epoch ms
}

/** Shape of each message received from /topic/ride/{id}/locations */
export interface RiderPositionMessage {
  rideId:          string;
  userId:          string;
  userName:        string;
  userAvatarUrl:   string | null;
  latitude:        number;
  longitude:       number;
  altitudeM:       number;
  speedKmh:        number;
  bearingDegrees:  number;
  accuracyMetres:  number;
  isLeader:        boolean;
  isSOS:           boolean;
  ts:              number;
  timestamp:       string; // ISO Instant from server
}

export interface ChatMessage {
  userId:    string;
  userName:  string;
  body:      string;
  timestamp: string;
}

export interface SafetyAlert {
  type:      'SOS' | 'SPEED' | 'PROXIMITY';
  userId:    string;
  userName:  string;
  latitude:  number;
  longitude: number;
  message:   string;
  timestamp: string;
}

export interface Waypoint {
  id?: string;
  latitude: number;
  longitude: number;
  name?: string;
  type?: string;
  orderIndex?: number;
  reached?: boolean;
}

export interface Hazard {
  id: string;
  reporterId: string;
  coords: [number, number];
  timestamp: number;
}

export interface RideRouteUpdate {
  rideId: string;
  newRouteGeoJson: string;
  waypoints?: Waypoint[];
  updatedByUserId?: string;
  updatedByName?: string;
  updatedAt?: string;
}

export interface RideStatusUpdate {
  id: string;
  name: string;
  inviteCode: string;
  leaderId: string;
  status: 'waiting' | 'active' | 'completed';
  speedLimit: number;
  startCoordinates?: number[];
  endCoordinates?: number[];
  routeGeometry?: any;
}

/** Callbacks injected by the consumer — avoids stale-closure setState anti-pattern */
export interface RideSocketCallbacks {
  onRiderPosition?: (msg: RiderPositionMessage) => void;
  onChatMessage?:   (msg: ChatMessage)          => void;
  onSafetyAlert?:   (alert: SafetyAlert)        => void;
  onRouteUpdate?:   (update: RideRouteUpdate)   => void;
  onRideStatus?:    (update: RideStatusUpdate)  => void;
  onHazard?:        (hazard: Hazard)            => void;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Manages the STOMP WebSocket lifecycle for a single ride session.
 *
 * Design decisions:
 * - Callbacks are stored in a ref so callers can pass fresh closures each render
 *   without causing the useEffect to re-subscribe.
 * - publishPosition() is a stable function reference (useCallback with empty deps)
 *   so it is safe to list in other hooks' dependency arrays.
 * - On unmount, unsubscribes all topics but does NOT call stompClient.disconnect()
 *   because the singleton client may be shared across re-mounts during fast navigation.
 */
export function useRideSocket(rideId: string, callbacks: RideSocketCallbacks = {}) {
  const callbacksRef = useRef<RideSocketCallbacks>(callbacks);

  // Keep the callbacks ref fresh every render without triggering re-subscription
  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  // ── STOMP SUBSCRIPTION LIFECYCLE ───────────────────────────────────────────
  //
  // KEY ARCHITECTURAL CHANGE (P0.1 fix):
  // Subscriptions are now registered DIRECTLY on the stompClient, NOT inside
  // the onConnect callback. The new StompClient stores them in pendingSubscriptions
  // and replays them on EVERY reconnect automatically.
  //
  // Old broken pattern:
  //   stompClient.connect(() => { stompClient.subscribe(topic, ...) })
  //   → If remounted while already connected, onConnect never fires → deaf
  //F
  // New correct pattern:
  //   stompClient.subscribe(topic, ...)   ← always registers
  //   stompClient.connect(...)            ← activates + replays all subscriptions
  //   → Remount = re-register + immediate activation = always live
  //
  useEffect(() => {
    if (!rideId) return;

    const topicLocations = `/topic/ride/${rideId}/locations`;
    const topicChat      = `/topic/ride/${rideId}/chat`;
    const topicSafety    = `/topic/ride/${rideId}/safety`;
    const topicRoute     = `/topic/ride/${rideId}/route`;
    const topicStatus    = `/topic/ride/${rideId}/status`;
    const topicHazards   = `/topic/ride/${rideId}/hazards`;

    // ── Step 1: Register all subscriptions (safe even if not yet connected) ──
    stompClient.subscribe(topicLocations, (msg: RiderPositionMessage) => {
      callbacksRef.current.onRiderPosition?.(msg);
    });
    stompClient.subscribe(topicChat, (msg: ChatMessage) => {
      callbacksRef.current.onChatMessage?.(msg);
    });
    stompClient.subscribe(topicSafety, (alert: SafetyAlert) => {
      callbacksRef.current.onSafetyAlert?.(alert);
    });
    stompClient.subscribe(topicRoute, (update: RideRouteUpdate) => {
      callbacksRef.current.onRouteUpdate?.(update);
    });
    stompClient.subscribe(topicStatus, (update: RideStatusUpdate) => {
      callbacksRef.current.onRideStatus?.(update);
    });
    stompClient.subscribe(topicHazards, (hazard: Hazard) => {
      callbacksRef.current.onHazard?.(hazard);
    });

    // ── Step 2: Ensure connection (fires onConnect + replaySubscriptions) ────
    stompClient.connect(
      () => console.log(`[STOMP] Subscribed to ride ${rideId}`),
      (error) => console.error('[STOMP] Connection error:', error),
    );

    // ── Cleanup: remove this ride's subscriptions on unmount/rideId change ───
    // NOTE: do NOT call stompClient.disconnect() — the singleton persists across
    // screen transitions. It is explicitly disconnected on logout only.
    return () => {
      stompClient.unsubscribe(topicLocations);
      stompClient.unsubscribe(topicChat);
      stompClient.unsubscribe(topicSafety);
      stompClient.unsubscribe(topicRoute);
      stompClient.unsubscribe(topicStatus);
      stompClient.unsubscribe(topicHazards);
    };
  }, [rideId]);

  // ── PUBLISH HELPERS ────────────────────────────────────────────────────

  /** Publish your own position to the backend telemetry pipeline */
  const publishPosition = useCallback((payload: RiderPositionPayload): void => {
    if (!rideId) {
      console.warn('[STOMP] publishPosition: rideId is empty');
      return;
    }
    console.log(`🚀 [STOMP] Broadcasting location to server: Lat ${payload.latitude}, Lng ${payload.longitude}, Speed: ${payload.speedKmh}`);
    stompClient.send(`/app/ride/${rideId}/position`, payload);
  }, [rideId]);

  /** Publish a chat message to the ride group */
  const publishChat = useCallback((body: string, userId: string, userName: string): void => {
    if (!rideId) return;
    stompClient.send(`/app/ride/${rideId}/chat`, { senderId: userId, senderName: userName, content: body });
  }, [rideId]);

  /**
   * Publish an SOS alert.
   * Routes through /app/ → Spring @MessageMapping → security check → broadcast.
   * Falls back to direct topic broadcast if backend has no SOS controller yet.
   */
  const publishSOS = useCallback((userId: string, latitude: number, longitude: number, userName: string = 'Rider'): void => {
    if (!rideId) return;
    stompClient.send(`/app/ride/${rideId}/sos`, { userId, userName, latitude, longitude });
  }, [rideId]);

  /**
   * Publish a Hazard ping.
   * Routes through /app/ → Spring @MessageMapping → membership check → broadcast.
   */
  const publishHazard = useCallback((hazard: Hazard): void => {
    if (!rideId) return;
    stompClient.send(`/app/ride/${rideId}/hazards`, hazard);
  }, [rideId]);

  return { publishPosition, publishChat, publishSOS, publishHazard };
}
