package com.ridesync.domain.feed.dto;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class RideStoryDto {
    private String id;
    private String authorId;
    private String authorName;
    private String title;
    private String description;
    private Double distanceKm;
    private String durationStr;
    private String staticMapImageUrl;
    private String routeGeoJson;
    private LocalDateTime createdAt;
}
