package com.ridesync.domain.feed.service.impl;

import com.ridesync.domain.feed.dto.RideStoryDto;
import com.ridesync.domain.feed.entity.RideStory;
import com.ridesync.domain.feed.repository.RideStoryRepository;
import com.ridesync.domain.feed.service.RideStoryService;
import com.ridesync.domain.ride.dto.RideStatsDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class RideStoryServiceImpl implements RideStoryService {

    private final RideStoryRepository rideStoryRepository;

    @Override
    @Transactional(readOnly = true)
    public Page<RideStoryDto> getFeed(Pageable pageable) {
        log.info("[FEED] Fetching ride stories feed, page {}", pageable.getPageNumber());
        Page<RideStory> stories = rideStoryRepository.findAllByOrderByCreatedAtDesc(pageable);
        
        return stories.map(story -> {
            RideStoryDto dto = new RideStoryDto();
            dto.setId(story.getId());
            dto.setAuthorId(story.getAuthorId());
            dto.setAuthorName(story.getAuthorName());
            dto.setTitle(story.getTitle());
            dto.setDescription(story.getDescription());
            dto.setDistanceKm(story.getDistanceKm());
            dto.setDurationStr(story.getDurationStr());
            dto.setStaticMapImageUrl(story.getStaticMapImageUrl());
            dto.setRouteGeoJson(story.getRouteGeoJson());
            dto.setCreatedAt(story.getCreatedAt());
            return dto;
        });
    }

    @Override
    @Transactional
    public void publishRide(RideStatsDto stats, String authorId, String authorName, String title, String description) {
        log.info("[FEED] Publishing new ride story by {}", authorName);
        
        // 1. Calculate duration string helper
        long durationSec = stats.getDurationSeconds();
        long h = durationSec / 3600;
        long m = (durationSec % 3600) / 60;
        long s = durationSec % 60;
        String durationStr = h > 0 ? String.format("%dh %dm", h, m) : String.format("%dm %ds", m, s);

        // 2. Simulate calling Mapbox Static Images API
        // In a real app we would encode the geojson path into the URL or call an external service
        String simulatedStaticMapUrl = "https://api.mapbox.com/styles/v1/mapbox/dark-v11/static/geojson(...)/auto/600x400?access_token=MOCK_TOKEN";
        
        // 3. Map to Entity
        RideStory story = RideStory.builder()
                .authorId(authorId)
                .authorName(authorName)
                .title(title)
                .description(description)
                .distanceKm(stats.getDistanceKm())
                .durationStr(durationStr)
                .routeGeoJson(stats.getRouteSnapshotGeoJson())
                .staticMapImageUrl(simulatedStaticMapUrl)
                .createdAt(LocalDateTime.now())
                .build();
                
        // 4. Persist
        rideStoryRepository.save(story);
        log.info("[FEED] Ride story published successfully. ID: {}", story.getId());
    }
}
