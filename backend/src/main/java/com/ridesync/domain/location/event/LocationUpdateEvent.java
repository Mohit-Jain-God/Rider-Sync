package com.ridesync.domain.location.event;

import com.ridesync.domain.location.dto.RiderPositionMessage;
import lombok.Getter;
import org.springframework.context.ApplicationEvent;

@Getter
public class LocationUpdateEvent extends ApplicationEvent {
    private final RiderPositionMessage position;
    private final String rideId;
    private final int rideMaxSpeedKmh;

    public LocationUpdateEvent(Object source, RiderPositionMessage position, String rideId, int rideMaxSpeedKmh) {
        super(source);
        this.position = position;
        this.rideId = rideId;
        this.rideMaxSpeedKmh = rideMaxSpeedKmh;
    }
}
