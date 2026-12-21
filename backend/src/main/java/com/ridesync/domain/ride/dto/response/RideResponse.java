package com.ridesync.domain.ride.dto.response;

import com.ridesync.domain.ride.entity.Ride;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Data
@Builder
public class RideResponse {
    private UUID id;
    private String name;
    private String inviteCode;
    private UUID leaderId;
    private String status;
    private short speedLimit;
    private List<Double> startCoordinates;
    private List<Double> endCoordinates;
    private List<Map<String, String>> waypoints;
    private Object routeGeometry;
    private BigDecimal distanceKm;
    private Integer estimatedMins;
    private Instant startedAt;
    private Instant endedAt;
    private Instant createdAt;
    private Instant updatedAt;

    public static RideResponse from(Ride ride) {
        if (ride == null) {
            return null;
        }
        return RideResponse.builder()
                .id(ride.getId())
                .name(ride.getName())
                .inviteCode(ride.getInviteCode())
                .leaderId(ride.getLeaderId())
                .status(ride.getStatus())
                .speedLimit(ride.getSpeedLimit())
                .startCoordinates(ride.getStartCoordinates())
                .endCoordinates(ride.getEndCoordinates())
                .waypoints(ride.getWaypoints())
                .routeGeometry(ride.getRouteGeometry())
                .distanceKm(ride.getDistanceKm())
                .estimatedMins(ride.getEstimatedMins())
                .startedAt(ride.getStartedAt())
                .endedAt(ride.getEndedAt())
                .createdAt(ride.getCreatedAt())
                .updatedAt(ride.getUpdatedAt())
                .build();
    }
}
