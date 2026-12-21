package com.ridesync.domain.ride.dto;

import lombok.Data;

@Data
public class RideStatsDto {
    private double distanceKm;
    private long durationSeconds;
    private String routeSnapshotGeoJson;
    private boolean autoClosed;
}
