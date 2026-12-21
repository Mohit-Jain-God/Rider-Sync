package com.ridesync.domain.location;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.time.Instant;
import java.util.Map;

/**
 * Handles SOS and safety alert messages from riders.
 *
 * Clients publish to:  /app/ride/{rideId}/sos
 * All riders receive:  /topic/ride/{rideId}/safety
 *
 * The principal override prevents a client from sending an SOS under another
 * rider's userId. If you hit SOS, your authenticated identity is stamped on it.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class SafetyController {

    private final SimpMessagingTemplate messagingTemplate;
    private final com.ridesync.security.RideAccess rideAccess;
    private final com.ridesync.domain.user.service.UserService userService;

    @MessageMapping("/ride/{rideId}/sos")
    public void handleSOS(
            @DestinationVariable String rideId,
            @Payload Map<String, Object> payload,
            Principal principal) {

        // Stamp the authenticated userId — cannot be spoofed by the client
        rideAccess.requireMember(rideId, principal);
        String userId = principal.getName();
        String userName = userService.findById(java.util.UUID.fromString(userId)).getName();
        if (!(payload.get("latitude") instanceof Number lat) || !(payload.get("longitude") instanceof Number lon)) return;
        double latitude = lat.doubleValue();
        double longitude = lon.doubleValue();

        if (!Double.isFinite(latitude) || Math.abs(latitude) > 90 || !Double.isFinite(longitude) || Math.abs(longitude) > 180) return;
        log.warn("[SOS] Emergency alert accepted");

        // Build the safety alert that all subscribers will receive
        Map<String, Object> alert = Map.of(
            "type",      "SOS",
            "userId",    userId,
            "userName",  userName,
            "latitude",  latitude,
            "longitude", longitude,
            "message",   "SOS — Emergency assistance needed",
            "timestamp", Instant.now().toString()
        );

        messagingTemplate.convertAndSend(
                "/topic/ride/" + rideId + "/safety", alert);
    }
}
