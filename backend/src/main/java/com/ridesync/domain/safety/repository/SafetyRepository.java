package com.ridesync.domain.safety.repository;

import com.ridesync.domain.safety.entity.SafetyEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SafetyRepository extends JpaRepository<SafetyEvent, UUID> {
    List<SafetyEvent> findByRideIdOrderByCreatedAtDesc(UUID rideId);
    List<SafetyEvent> findByRideIdAndResolvedAtIsNull(UUID rideId);
}
