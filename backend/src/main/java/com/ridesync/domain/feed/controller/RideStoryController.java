package com.ridesync.domain.feed.controller;

import com.ridesync.domain.feed.dto.RideStoryDto;
import com.ridesync.domain.feed.service.RideStoryService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Slf4j
@RestController
@RequestMapping("/api/v1/stories")
@RequiredArgsConstructor
public class RideStoryController {

    private final RideStoryService rideStoryService;

    @GetMapping("/feed")
    public ResponseEntity<Page<RideStoryDto>> getFeed(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        
        log.info("[API] GET /api/v1/stories/feed?page={}&size={}", page, size);
        Pageable pageable = PageRequest.of(Math.max(0, page), Math.max(1, Math.min(size, 50)));
        Page<RideStoryDto> feed = rideStoryService.getFeed(pageable);
        
        return ResponseEntity.ok(feed);
    }
}
