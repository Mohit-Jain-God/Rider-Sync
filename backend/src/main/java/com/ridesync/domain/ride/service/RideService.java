package com.ridesync.domain.ride.service;

import com.ridesync.domain.ride.dto.response.RideMemberResponse;
import com.ridesync.domain.ride.dto.response.RideResponse;
import com.ridesync.domain.ride.dto.response.RideRouteUpdate;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface RideService {
    RideResponse createRide(String name, short speedLimit, UUID leaderId, List<Double> startCoords, List<Double> endCoords, String routeGeometry, List<Map<String, String>> waypoints);
    RideResponse findByInviteCode(String inviteCode);
    RideResponse findById(UUID rideId);
    RideMemberResponse joinRide(String inviteCode, UUID userId);
    RideRouteUpdate updateRoute(UUID rideId, UUID userId, com.ridesync.domain.ride.dto.request.UpdateRouteRequest request);
    RideResponse startRide(UUID rideId, UUID leaderId);
    RideResponse endRide(UUID rideId, UUID leaderId);
    List<RideMemberResponse> getActiveMembers(UUID rideId);
    boolean isMember(UUID rideId, UUID userId);
}
