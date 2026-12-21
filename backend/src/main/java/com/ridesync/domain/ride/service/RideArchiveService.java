package com.ridesync.domain.ride.service;

import com.ridesync.domain.ride.dto.RideStatsDto;

public interface RideArchiveService {
    void archiveRide(String rideId, RideStatsDto finalStats);
}
