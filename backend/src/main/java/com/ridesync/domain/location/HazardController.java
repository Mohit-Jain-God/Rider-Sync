package com.ridesync.domain.location;

import com.ridesync.api.websocket.Hazard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;

/**
 * Handles hazard pin messages from riders.
 *
 * Clients publish to:  /app/ride/{rideId}/hazards
 * All riders receive:  /topic/ride/{rideId}/hazards
 *
 * The backend validates that the principal is authenticated before fanning out.
 * This prevents unauthenticated clients from spamming hazard pins on other rides.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class HazardController {

    private final SimpMessagingTemplate messagingTemplate;
    private final com.ridesync.security.RideAccess rideAccess;

    @MessageMapping("/ride/{rideId}/hazards")
    public void handleHazard(
            @DestinationVariable String rideId,
            @Payload Hazard hazard,
            Principal principal) {

        // Override reporterId with authenticated principal to prevent spoofing
        rideAccess.requireMember(rideId, principal);
        hazard.setReporterId(principal.getName());

        if (hazard.getCoords() == null || hazard.getCoords().size() != 2) return;
        log.info("[HAZARD] Report accepted");

        messagingTemplate.convertAndSend(
                "/topic/ride/" + rideId + "/hazards", hazard);
    }
}
