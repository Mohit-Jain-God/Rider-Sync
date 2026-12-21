package com.ridesync.domain.safety.service;

import com.ridesync.domain.safety.dto.SafetyEventMessage;
import com.ridesync.domain.safety.entity.SafetyEvent;

import java.util.List;
import java.util.UUID;

public interface SafetyService {
    SafetyEvent saveSafetyEvent(SafetyEventMessage message);
    List<SafetyEvent> getRideSafetyEvents(UUID rideId);
    void resolveEvent(UUID eventId, UUID resolverId);
}
