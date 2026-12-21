package com.ridesync.domain.lifecycle;

import com.ridesync.domain.ride.dto.RideStatsDto;
import com.ridesync.domain.ride.service.RideArchiveService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/v1/rides")
@RequiredArgsConstructor
public class RideLifecycleController {

    private final RideArchiveService rideArchiveService;
    private final com.ridesync.domain.ride.service.RideService rideService;

    @PostMapping("/{rideId}/finish")
    public ResponseEntity<Void> finishRide(@PathVariable String rideId, @RequestBody RideStatsDto finalStats, @org.springframework.security.core.annotation.AuthenticationPrincipal String userId) {
        var ride = rideService.findById(java.util.UUID.fromString(rideId));
        if (userId == null || !ride.getLeaderId().toString().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("Ride leader required");
        }
        log.info("[LIFECYCLE] Finishing ride {} from API", rideId);
        
        // Ensure manual closure flag
        finalStats.setAutoClosed(false);
        
        rideArchiveService.archiveRide(rideId, finalStats);
        return ResponseEntity.ok().build();
    }
}
