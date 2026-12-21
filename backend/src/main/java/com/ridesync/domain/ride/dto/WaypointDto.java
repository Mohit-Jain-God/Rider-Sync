package com.ridesync.domain.ride.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WaypointDto {
    private UUID id;
    private double latitude;
    private double longitude;
    private String name;           // 'Shell Petrol Pump', 'Hotel Taj'
    private String type;           // FUEL, FOOD, HOTEL, SCENIC, CUSTOM
    private int orderIndex;        // Position in waypoint sequence
    private boolean reached;       // True once leader passes it
}
