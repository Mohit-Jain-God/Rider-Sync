package com.ridesync.domain.safety.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SafetyEventMessage {
    private String id;
    private String rideId;
    private String userId;
    private String userName;
    private String type;         // sos | crash_detected | speed_violation | geofence_exit
    private String severity;     // low | medium | high | critical
    private double lat;
    private double lng;
    private double speedKmh;
    private String message;
    private long ts;
}
