package com.ridesync.domain.location;

import com.ridesync.domain.location.dto.RiderPositionMessage;
import com.ridesync.domain.location.service.LocationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.http.ResponseEntity;

/**
 * STOMP endpoint for real-time position telemetry.
 *
 * PIPELINE ORDER (non-negotiable):
 *   1. Validate + filter bad GPS
 *   2. FAN-OUT (broadcast) — the ONLY synchronous operation
 *   3. processLocation() — async: Redis → DB → Safety event
 *
 * This method MUST complete in < 5ms. Every line below convertAndSend is async.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class LocationController {

    private final LocationService locationService;
    private final com.ridesync.security.RideAccess rideAccess;
    private final SimpMessagingTemplate messagingTemplate;

    private static final float MAX_ACCURACY_METRES = 100.0f;

    /**
     * Clients publish to: /app/ride/{rideId}/position
     * All riders receive on: /topic/ride/{rideId}/locations
     */
    @MessageMapping("/ride/{rideId}/position")
    public void handlePosition(
            @DestinationVariable String rideId,
            @Payload RiderPositionMessage msg,
            Principal principal) {

        // ── SECURITY: Override userId with authenticated principal ─────────
        // Prevents any client from spoofing another rider's position
        stampIdentity(rideId, msg, principal);

        // ── STAMP: Server-side Instant for downstream latency measurement ──
        msg.setRideId(rideId);
        msg.setTimestamp(Instant.now());

        // ── ACCURACY FILTER: Drop GPS noise before it pollutes all riders ──
        // Bad GPS (tunnel exit, urban canyon) causes icon teleportation
        if (!validPosition(msg)) {
            log.debug("[LOC] Dropped noisy GPS: accuracy={:.1f}m userId={} rideId={}",
                    msg.getAccuracyMetres(), msg.getUserId(), rideId);
            return;
        }

        // ── STEP 1: FAN-OUT FIRST ─────────────────────────────────────────
        // Broadcast to ALL riders in this ride IMMEDIATELY.
        // This is the ONLY synchronous operation on this thread.
        // Every ms of delay here = every rider sees stale positions.
        messagingTemplate.convertAndSend(
                "/topic/ride/" + rideId + "/locations", msg);

        // ── STEP 2: ASYNC BACKGROUND OPS ──────────────────────────────────
        // Redis cache, throttled DB write, and Safety event publication
        // all happen on the @Async thread pool — NEVER block the STOMP thread.
        locationService.processLocation(msg);
    }

    /**
     * HTTP fallback for Background OS Tracking.
     * When screen is OFF, Expo Task Manager posts here.
     */
    @PostMapping("/api/v1/rides/{rideId}/location")
    @ResponseBody
    public ResponseEntity<Void> handleBackgroundPosition(
            @PathVariable String rideId,
            @RequestBody RiderPositionMessage msg,
            Principal principal) {

        stampIdentity(rideId, msg, principal);

        msg.setRideId(rideId);
        msg.setTimestamp(Instant.now());

        if (!validPosition(msg)) {
            log.debug("[LOC-BG] Dropped noisy GPS: accuracy={:.1f}m userId={} rideId={}",
                    msg.getAccuracyMetres(), msg.getUserId(), rideId);
            return ResponseEntity.ok().build();
        }

        messagingTemplate.convertAndSend(
                "/topic/ride/" + rideId + "/locations", msg);

        locationService.processLocation(msg);

        return ResponseEntity.ok().build();
    }

    /**
     * Batch HTTP fallback for Offline Queue Syncing.
     */
    @PostMapping("/api/v1/rides/{rideId}/locations/batch")
    @ResponseBody
    public ResponseEntity<Void> handleBackgroundPositionsBatch(
            @PathVariable String rideId,
            @RequestBody java.util.List<RiderPositionMessage> messages,
            Principal principal) {
        
        rideAccess.requireMember(rideId, principal);
        if (messages == null || messages.size() > 100) return ResponseEntity.badRequest().build();
        for (RiderPositionMessage msg : messages) {
            stampIdentity(rideId, msg, principal);
            msg.setTimestamp(Instant.now());
            
            msg.setRideId(rideId);
            
            // Only process if accuracy is acceptable
            if (validPosition(msg)) {
                // Broadcast for any late joiners/syncing
                messagingTemplate.convertAndSend("/topic/ride/" + rideId + "/locations", msg);
                locationService.processLocation(msg);
            }
        }
        return ResponseEntity.ok().build();
    }
    private void stampIdentity(String rideId, RiderPositionMessage msg, Principal principal) {
        var member = rideAccess.requireMember(rideId, principal);
        if (msg == null) throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Missing position");
        msg.setUserId(principal.getName());
        msg.setLeader("leader".equals(member.getRole()));
        msg.setSOS(false);
    }

    private boolean validPosition(RiderPositionMessage msg) {
        return Double.isFinite(msg.getLatitude()) && Math.abs(msg.getLatitude()) <= 90
            && Double.isFinite(msg.getLongitude()) && Math.abs(msg.getLongitude()) <= 180
            && Double.isFinite(msg.getSpeedKmh()) && msg.getSpeedKmh() >= 0
            && Float.isFinite(msg.getAccuracyMetres()) && msg.getAccuracyMetres() >= 0
            && msg.getAccuracyMetres() <= MAX_ACCURACY_METRES;
    }
}
