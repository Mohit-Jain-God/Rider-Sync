package com.ridesync.domain.safety.engine;

import com.ridesync.domain.location.dto.RiderPositionMessage;
import com.ridesync.domain.location.event.LocationUpdateEvent;
import com.ridesync.domain.ride.dto.response.RideResponse;
import com.ridesync.domain.safety.dto.SafetyEventMessage;
import com.ridesync.domain.safety.service.SafetyService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class SafetyEngine {

    private final SimpMessagingTemplate messagingTemplate;
    private final RedisTemplate<String, Object> redisTemplate;
    private final SafetyService safetyService;

    @Async("safetyThreadPool")
    @EventListener
    public void onLocationUpdate(LocationUpdateEvent event) {
        try {
            checkSpeedViolation(event);
            // More safety checks can be added here (e.g., rider separation, geofence)
        } catch (Exception e) {
            log.error("Error processing safety rules for ride={}", event.getRideId(), e);
        }
    }

    private void checkSpeedViolation(LocationUpdateEvent event) {
        RiderPositionMessage pos = event.getPosition();

        double speed = pos.getSpeedKmh();
        double limit = event.getRideMaxSpeedKmh() * 1.2; // 20% grace

        if (speed > limit) {
            String lockKey = "safety:" + event.getRideId() + ":" + pos.getUserId() + ":speed_lock";
            Boolean isAbsent = redisTemplate.opsForValue().setIfAbsent(lockKey, "1", Duration.ofSeconds(30));

            if (Boolean.TRUE.equals(isAbsent)) {
                log.info("Speed violation detected for user={} in ride={}, speed={} limit={}",
                        pos.getUserId(), event.getRideId(), speed, limit);

                SafetyEventMessage alert = SafetyEventMessage.builder()
                        .id(UUID.randomUUID().toString())
                        .rideId(event.getRideId())
                        .userId(pos.getUserId())
                        .userName(pos.getUserName())
                        .type("speed_violation")
                        .severity("medium")
                        .lat(pos.getLatitude())
                        .lng(pos.getLongitude())
                        .speedKmh(speed)
                        .message(String.format("Speed limit exceeded (%.1f km/h)", speed))
                        .ts(System.currentTimeMillis())
                        .build();

                // 1. Broadcast to group
                messagingTemplate.convertAndSend("/topic/ride/" + event.getRideId() + "/safety", alert);

                // 2. Persist to DB
                safetyService.saveSafetyEvent(alert);
            }
        }
    }
}
