package com.ridesync.domain.safety.service;

import com.ridesync.domain.safety.dto.SafetyEventMessage;
import com.ridesync.domain.safety.entity.SafetyEvent;
import com.ridesync.domain.safety.repository.SafetyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class SafetyServiceImpl implements SafetyService {

    private final SafetyRepository safetyRepository;

    @Override
    @Transactional
    public SafetyEvent saveSafetyEvent(SafetyEventMessage message) {
        SafetyEvent event = SafetyEvent.builder()
                .id(message.getId() != null ? UUID.fromString(message.getId()) : null)
                .rideId(UUID.fromString(message.getRideId()))
                .userId(UUID.fromString(message.getUserId()))
                .type(message.getType())
                .severity(message.getSeverity())
                .lat(message.getLat())
                .lng(message.getLng())
                .speedKmh(BigDecimal.valueOf(message.getSpeedKmh()))
                .metadata(message.getMessage()) // Storing message as metadata for now
                .build();
        return safetyRepository.save(event);
    }

    @Override
    public List<SafetyEvent> getRideSafetyEvents(UUID rideId) {
        return safetyRepository.findByRideIdOrderByCreatedAtDesc(rideId);
    }

    @Override
    @Transactional
    public void resolveEvent(UUID eventId, UUID resolverId) {
        SafetyEvent event = safetyRepository.findById(eventId)
                .orElseThrow(() -> new RuntimeException("Safety Event not found"));
        event.setResolvedAt(Instant.now());
        // In a real app we'd add resolverId to acknowledgedBy
        safetyRepository.save(event);
    }
}
