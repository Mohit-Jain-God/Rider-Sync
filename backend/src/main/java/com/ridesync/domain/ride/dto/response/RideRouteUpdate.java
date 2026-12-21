package com.ridesync.domain.ride.dto.response;

import com.ridesync.domain.ride.dto.WaypointDto;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RideRouteUpdate {
    private UUID rideId;
    private String newRouteGeoJson;
    private List<WaypointDto> waypoints;
    private UUID updatedByUserId;
    private String updatedByName;
    private Instant updatedAt;
}
