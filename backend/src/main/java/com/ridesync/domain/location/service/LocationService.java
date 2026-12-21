package com.ridesync.domain.location.service;

import com.ridesync.domain.location.dto.RiderPositionMessage;

/**
 * Location domain service contract.
 *
 * processLocation() is the ASYNC entry-point called by LocationController
 * AFTER the STOMP fan-out has already completed. It orchestrates:
 *   - Speed / bearing enrichment from prior Redis state
 *   - Redis cache write (TTL 60s)
 *   - Throttled PostgreSQL persist (every Nth message)
 *   - LocationUpdateEvent publication for SafetyEngine
 *
 * The three granular methods remain on the interface for testability.
 */
public interface LocationService {

    /**
     * Main async pipeline: enrich → Redis → DB → event.
     * Called AFTER STOMP broadcast completes. Runs on @Async thread pool.
     */
    void processLocation(RiderPositionMessage msg);

    void saveToRedis(RiderPositionMessage msg);

    void persistToDatabase(RiderPositionMessage msg);

    /** Legacy single-arg signature — delegates to shouldPersistForRide("unknown", userId) */
    boolean shouldPersist(String userId);

    /** Preferred: keyed by rideId:userId to prevent cross-ride counter bleed */
    boolean shouldPersistForRide(String rideId, String userId);

    void publishEvent(RiderPositionMessage msg);
}
