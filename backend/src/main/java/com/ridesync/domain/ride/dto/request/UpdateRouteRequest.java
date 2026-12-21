package com.ridesync.domain.ride.dto.request;

import com.ridesync.domain.ride.dto.WaypointDto;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateRouteRequest {
    @NotBlank
    private String newRouteGeoJson;
    private List<WaypointDto> waypoints;
}
