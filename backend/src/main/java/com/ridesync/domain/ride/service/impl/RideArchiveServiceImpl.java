package com.ridesync.domain.ride.service.impl;

import com.ridesync.domain.ride.dto.RideStatsDto;
import com.ridesync.domain.ride.entity.RideHistory;
import com.ridesync.domain.ride.repository.RideHistoryRepository;
import com.ridesync.domain.ride.service.RideArchiveService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class RideArchiveServiceImpl implements RideArchiveService {

    private final RideHistoryRepository rideHistoryRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final StringRedisTemplate redisTemplate;

    @Override
    @Transactional
    public void archiveRide(String rideId, RideStatsDto finalStats) {
        log.info("[ARCHIVE] Starting archival for ride {}", rideId);

        // Fetch basic ride data
        String leaderId = (String) redisTemplate.opsForHash().get("ride:" + rideId + ":info", "leaderId");
        if (leaderId == null) {
            leaderId = "unknown";
        }

        // 1. Broadcast RideEndedEvent to connected clients
        messagingTemplate.convertAndSend(
                "/topic/ride/" + rideId + "/events",
                Map.of(
                        "type", "RIDE_ENDED",
                        "rideId", rideId,
                        "autoClosed", finalStats.isAutoClosed()
                )
        );

        // 2. Map data to RideHistory JPA Entity and save to PostgreSQL
        RideHistory history = RideHistory.builder()
                .id(rideId)
                .leaderId(leaderId)
                .totalDistance(finalStats.getDistanceKm())
                .duration(finalStats.getDurationSeconds())
                .geoJsonRoute(finalStats.getRouteSnapshotGeoJson())
                .timestamp(Instant.now())
                .autoClosed(finalStats.isAutoClosed())
                .build();
        
        rideHistoryRepository.save(history);

        // 3. Explicitly delete all Redis keys associated with this rideId
        redisTemplate.delete("ride:" + rideId + ":info");
        redisTemplate.delete("ride:" + rideId + ":presence");
        redisTemplate.delete("ride:" + rideId + ":hazards");
        redisTemplate.delete("ride:" + rideId + ":route");
        
        log.info("[ARCHIVE] Successfully archived and cleaned up ride {}", rideId);
    }
}
