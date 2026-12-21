package com.ridesync.domain.feed.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ride_stories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RideStory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(name = "author_id", nullable = false)
    private String authorId;

    @Column(name = "author_name", nullable = false)
    private String authorName;

    @Column(name = "title")
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "distance_km")
    private Double distanceKm;

    @Column(name = "duration_str")
    private String durationStr;

    @Column(name = "static_map_image_url", columnDefinition = "TEXT")
    private String staticMapImageUrl;

    // CRITICAL: natively store the Mapbox LineString without escaping quotes
    @Column(name = "route_geo_json", columnDefinition = "jsonb")
    private String routeGeoJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
