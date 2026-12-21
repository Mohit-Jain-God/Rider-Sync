package com.ridesync.domain.location.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ridesync.common.util.GeographyUtils;
import com.ridesync.domain.location.dto.RiderPositionMessage;
import com.ridesync.domain.location.entity.LocationEvent;
import com.ridesync.domain.location.repository.LocationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class LocationServiceImpl implements LocationService {

    private final RedisTemplate<String, Object> redisTemplate;
    private final LocationRepository            locationRepository;
    private final com.ridesync.domain.ride.repository.RideRepository rideRepository;
    private final ApplicationEventPublisher     eventPublisher;
    private final ObjectMapper                  objectMapper;

    @Value("${app.location.persist-every-nth:5}")
    private int persistEveryNth;

    @Value("${app.location.redis-ttl-seconds:60}")
    private int redisTtlSeconds;

    // Redis key schema — must stay consistent with SafetyEngine and any analytics consumers
    private static final String KEY_POSITION    = "location:%s:%s";           // rideId, userId
    private static final String KEY_PERSIST_TTL = "loc:persist:%s:%s";        // rideId, userId
    private static final String KEY_ACTIVE      = "ride:members:%s";           // rideId

    // ── ASYNC PIPELINE ENTRY-POINT ────────────────────────────────────────
    // Called by LocationController AFTER the STOMP broadcast has already fired.
    // Runs on the locationThreadPool defined in AsyncConfig.
    @Override
    @Async("locationWriteExecutor")
    public void processLocation(RiderPositionMessage msg) {
        try {
            enrichFromPreviousState(msg);
            saveToRedis(msg);
            if (shouldPersistForRide(msg.getRideId(), msg.getUserId())) {
                persistToDatabase(msg);
            }
            publishEvent(msg);
        } catch (Exception e) {
            log.error("[LOC] processLocation failed userId={} rideId={}", msg.getUserId(), msg.getRideId(), e);
        }
    }

    // ── SPEED + BEARING ENRICHMENT ────────────────────────────────────────
    // If the client sends speed ≤ 0 or bearing = 0, derive from haversine delta
    // against the previously cached position. This makes the system robust to
    // devices where expo-location heading returns null.
    private void enrichFromPreviousState(RiderPositionMessage msg) {
        String posKey = String.format(KEY_POSITION, msg.getRideId(), msg.getUserId());
        try {
            Object raw = redisTemplate.opsForValue().get(posKey);
            if (raw == null) return;

            RiderPositionMessage prev = objectMapper.convertValue(raw, RiderPositionMessage.class);

            double distM = GeographyUtils.haversineMetres(
                    prev.getLatitude(),  prev.getLongitude(),
                    msg.getLatitude(),   msg.getLongitude());

            long deltaMs = msg.getTimestamp().toEpochMilli() - prev.getTimestamp().toEpochMilli();

            // ── Speed fallback ──────────────────────────────────────────
            if (msg.getSpeedKmh() <= 0 && deltaMs > 0) {
                double speedKmh = (distM / (deltaMs / 1000.0)) * 3.6;
                if (GeographyUtils.isPlausibleSpeed(speedKmh)) {
                    msg.setSpeedKmh(Math.round(speedKmh * 10.0) / 10.0);
                }
            }

            // ── Bearing fallback ────────────────────────────────────────
            // Only override if client sent 0 AND there's measurable movement (> 2m)
            if (msg.getBearingDegrees() == 0 && distM > 2.0) {
                msg.setBearingDegrees(GeographyUtils.bearingDegrees(
                        prev.getLatitude(), prev.getLongitude(),
                        msg.getLatitude(),  msg.getLongitude()));
            }

        } catch (Exception e) {
            log.debug("[LOC] Enrichment skipped (no prior state) userId={}", msg.getUserId());
        }
    }

    // ── REDIS CACHE ───────────────────────────────────────────────────────
    @Override
    public void saveToRedis(RiderPositionMessage msg) {
        String posKey    = String.format(KEY_POSITION, msg.getRideId(), msg.getUserId());
        String activeKey = String.format(KEY_ACTIVE,   msg.getRideId());
        try {
            redisTemplate.opsForValue().set(posKey, msg, Duration.ofSeconds(redisTtlSeconds));
            // Track active riders by score = epoch ms (for membership queries)
            redisTemplate.opsForZSet().add(activeKey, msg.getUserId(),
                    msg.getTimestamp().toEpochMilli());
        } catch (Exception e) {
            log.error("[LOC] Redis write failed userId={} rideId={}", msg.getUserId(), msg.getRideId(), e);
        }
    }

    // ── DB PERSIST (downsampled) ──────────────────────────────────────────
    @Override
    public void persistToDatabase(RiderPositionMessage msg) {
        try {
            LocationEvent event = LocationEvent.builder()
                    .rideId(UUID.fromString(msg.getRideId()))
                    .userId(UUID.fromString(msg.getUserId()))
                    .lat(msg.getLatitude())
                    .lng(msg.getLongitude())
                    .speedKmh(BigDecimal.valueOf(msg.getSpeedKmh()))
                    .heading(BigDecimal.valueOf(msg.getBearingDegrees()))
                    .accuracyM(BigDecimal.valueOf(msg.getAccuracyMetres()))
                    .altitudeM(BigDecimal.valueOf(msg.getAltitudeM()))
                    .recordedAt(msg.getTimestamp() != null ? msg.getTimestamp() : Instant.now())
                    .build();
            locationRepository.save(event);
        } catch (Exception e) {
            log.error("[LOC] DB persist failed userId={} rideId={}", msg.getUserId(), msg.getRideId(), e);
        }
    }

    // ── DOWNSAMPLE PREDICATE ──────────────────────────────────────────────
    // Uses Redis INCR instead of ConcurrentHashMap to fix two bugs:
    //   1. Memory leak: the map grew forever, one entry per distinct userId seen
    //   2. Cross-ride bleed: userId A's counter from Ride 1 carried over to Ride 2,
    //      causing the first N DB writes of the new ride to be silently dropped.
    // Keyed by rideId:userId so each ride gets fresh counters that auto-expire.
    @Override
    public boolean shouldPersist(String userId) {
        String rideId = "unknown"; // fallback — callers should pass rideId
        return shouldPersistForRide(rideId, userId);
    }

    public boolean shouldPersistForRide(String rideId, String userId) {
        String key = String.format("persist:count:%s:%s", rideId, userId);
        try {
            Long count = redisTemplate.opsForValue().increment(key);
            // Set TTL on first write so the key auto-expires after the ride window
            if (count != null && count == 1L) {
                redisTemplate.expire(key, java.time.Duration.ofHours(24));
            }
            return count != null && count % persistEveryNth == 0;
        } catch (Exception e) {
            log.warn("[LOC] Redis counter unavailable — persisting this point userId={}", userId);
            return true; // fail-open: persist if Redis is down
        }
    }

    // ── SAFETY EVENT ──────────────────────────────────────────────────────
    // Publishes LocationUpdateEvent with maxSpeedKmh so SafetyEngine can
    // evaluate speed violations without calling back into this domain.
    @Override
    public void publishEvent(RiderPositionMessage msg) {
        rideRepository.findById(UUID.fromString(msg.getRideId())).ifPresentOrElse(
                ride -> eventPublisher.publishEvent(
                        new com.ridesync.domain.location.event.LocationUpdateEvent(
                                this, msg, msg.getRideId(), ride.getSpeedLimit())),
                () -> log.warn("[LOC] publishEvent: ride not found rideId={}", msg.getRideId())
        );
    }
}
