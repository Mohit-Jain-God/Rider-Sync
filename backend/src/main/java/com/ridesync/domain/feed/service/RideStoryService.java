package com.ridesync.domain.feed.service;

import com.ridesync.domain.feed.dto.RideStoryDto;
import com.ridesync.domain.ride.dto.RideStatsDto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface RideStoryService {
    Page<RideStoryDto> getFeed(Pageable pageable);
    void publishRide(RideStatsDto stats, String authorId, String authorName, String title, String description);
}
