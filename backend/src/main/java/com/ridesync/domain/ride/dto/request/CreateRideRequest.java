package com.ridesync.domain.ride.dto.request;

import lombok.Data;
import java.util.List;
import java.util.Map;

@Data
public class CreateRideRequest {
    private String name;
    private short speedLimit;
    private List<Double> startCoordinates;
    private List<Double> endCoordinates;
    private String routeGeometry;
    private List<Map<String, String>> waypoints;
}
