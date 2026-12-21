package com.ridesync.domain.lifecycle.cron;

import com.ridesync.domain.ride.dto.RideStatsDto;
import com.ridesync.domain.ride.service.RideArchiveService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Set;

@Slf4j
@Component
@RequiredArgsConstructor
public class RideSweeperCron {

    private final StringRedisTemplate redisTemplate;
    private final RideArchiveService rideArchiveService;

    // Scan every 15 minutes (900000 ms)
    @Scheduled(fixedRate = 900000)
    public void sweepAbandonedRides() {
        log.info("[SWEEPER] Starting sweep for abandoned rides...");

        // Scan Redis for active rides (assuming active rides have an info hash)
        Set<String> rideInfoKeys = redisTemplate.keys("ride:*:info");
        if (rideInfoKeys == null || rideInfoKeys.isEmpty()) {
            return;
        }

        long now = Instant.now().toEpochMilli();
        long TWO_HOURS_MS = 2 * 60 * 60 * 1000L;

        for (String key : rideInfoKeys) {
            String[] parts = key.split(":");
            if (parts.length < 3) continue;
            String rideId = parts[1];
            
            // Check last heartbeat in Redis
            String lastHeartbeatStr = (String) redisTemplate.opsForHash().get(key, "lastHeartbeat");
            long lastHeartbeat = lastHeartbeatStr != null ? Long.parseLong(lastHeartbeatStr) : 0L;

            // If heartbeat was not updated for over 2 hours, archive and close it
            if (lastHeartbeat > 0 && (now - lastHeartbeat) > TWO_HOURS_MS) {
                log.warn("[SWEEPER] Auto-closing abandoned ride: {}", rideId);
                
                RideStatsDto stats = new RideStatsDto();
                stats.setAutoClosed(true);
                stats.setDistanceKm(0.0);
                stats.setDurationSeconds((now - lastHeartbeat) / 1000);
                stats.setRouteSnapshotGeoJson(null);
                
                rideArchiveService.archiveRide(rideId, stats);
            } else if (lastHeartbeat == 0) {
                 // For safety: if no heartbeat was ever recorded, check ride start time
                 // (Omitted here for brevity, but would act as fallback)
            }
        }
        
        log.info("[SWEEPER] Finished sweep.");
    }
}
