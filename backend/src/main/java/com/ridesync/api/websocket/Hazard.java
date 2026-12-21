package com.ridesync.api.websocket;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * Hazard ping payload — matches the frontend Hazard interface in useRideSocket.ts
 *
 * Frontend sends:
 *   { id, reporterId, coords: [lon, lat], timestamp }
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Hazard {
    private String id;
    private String reporterId;
    private List<Double> coords;   // [longitude, latitude]
    private long timestamp;
}
