package com.ridesync.domain.location.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/**
 * Telemetry payload flowing in both directions:
 *   CLIENT → STOMP /app/ride/{id}/position
 *   SERVER → STOMP /topic/ride/{id}/locations  (fan-out)
 *
 * Field naming is intentionally aligned with the frontend TypeScript interface
 * RiderPositionPayload so Jackson serialisation is zero-config.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RiderPositionMessage {

    // ── Ride / User Identity ──────────────────────────────────────────────
    private String  rideId;
    private String  userId;
    private String  userName;        // Drives SymbolLayer text label on map
    private String  userAvatarUrl;   // Reserved for future custom avatar markers

    // ── Position ──────────────────────────────────────────────────────────
    private double  latitude;
    private double  longitude;
    private double  altitudeM;       // Metres above sea level (optional, can be 0)

    // ── Motion ────────────────────────────────────────────────────────────
    private double  speedKmh;        // km/h — frontend sends m/s * 3.6
    private double  bearingDegrees;  // 0–360, 0 = North. Drives iconRotate on SymbolLayer
    private float   accuracyMetres;  // GPS horizontal accuracy. Messages > 50m are dropped

    // ── Role Flags ────────────────────────────────────────────────────────
    private boolean isLeader;        // Leader gets crown icon on SymbolLayer
    private boolean isSOS;           // SOS rider gets red pulsing icon

    // ── Timestamps ────────────────────────────────────────────────────────
    private long    ts;              // Client epoch ms (for latency measurement)
    private Instant timestamp;       // Server-stamped Instant (set in LocationController)
}
