package com.ridesync.domain.ride.service;

import com.ridesync.common.util.RideCodeGenerator;
import com.ridesync.domain.ride.dto.response.RideMemberResponse;
import com.ridesync.domain.ride.dto.response.RideResponse;
import com.ridesync.domain.ride.entity.Ride;
import com.ridesync.domain.ride.entity.RideMember;
import com.ridesync.domain.ride.repository.RideRepository;
import com.ridesync.domain.ride.repository.RideMemberRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import com.ridesync.domain.ride.dto.request.UpdateRouteRequest;
import com.ridesync.domain.ride.dto.response.RideRouteUpdate;
import com.ridesync.domain.ride.dto.WaypointDto;

@Service
@RequiredArgsConstructor
public class RideServiceImpl implements RideService {

    private final RideRepository rideRepository;
    private final RideMemberRepository rideMemberRepository;

    @Override
    @Transactional
    public RideResponse createRide(String name, short speedLimit, UUID leaderId, List<Double> startCoords, List<Double> endCoords, String routeGeometry, List<Map<String, String>> waypoints) {
        String code;
        int attempts = 0;
        do {
            code = RideCodeGenerator.generate();
            attempts++;
        } while (rideRepository.findByInviteCode(code).isPresent() && attempts < 10);

        Ride ride = Ride.builder()
                .name(name)
                .inviteCode(code)
                .leaderId(leaderId)
                .speedLimit(speedLimit)
                .startCoordinates(startCoords)
                .endCoordinates(endCoords)
                .routeGeometry(routeGeometry)
                .waypoints(waypoints != null ? waypoints : List.of())
                .status("waiting")
                .build();
        ride = rideRepository.save(ride);

        RideMember leaderMember = RideMember.builder()
                .rideId(ride.getId())
                .userId(leaderId)
                .role("leader")
                .build();
        rideMemberRepository.save(leaderMember);

        return RideResponse.from(ride);
    }

    @Override
    public RideResponse findByInviteCode(String inviteCode) {
        Ride ride = rideRepository.findByInviteCode(inviteCode.toUpperCase())
                .orElseThrow(() -> new RuntimeException("Invalid invite code"));
        return RideResponse.from(ride);
    }

    @Override
    public RideResponse findById(UUID rideId) {
        Ride ride = getRideEntity(rideId);
        return RideResponse.from(ride);
    }

    @Override
    @Transactional
    public RideMemberResponse joinRide(String inviteCode, UUID userId) {
        Ride ride = rideRepository.findByInviteCode(inviteCode.toUpperCase())
                .orElseThrow(() -> new RuntimeException("Invalid invite code"));

        if (!"waiting".equals(ride.getStatus()) && !"active".equals(ride.getStatus())) {
            throw new RuntimeException("Ride is not accepting new riders");
        }

        if (rideMemberRepository.existsByRideIdAndUserId(ride.getId(), userId)) {
            RideMember existingMember = rideMemberRepository.findByRideIdAndUserId(ride.getId(), userId).orElseThrow();
            return RideMemberResponse.from(existingMember);
        }

        RideMember member = RideMember.builder()
                .rideId(ride.getId())
                .userId(userId)
                .role("rider")
                .build();
        return RideMemberResponse.from(rideMemberRepository.save(member));
    }

    @Override
    @Transactional
    public RideRouteUpdate updateRoute(UUID rideId, UUID userId, UpdateRouteRequest request) {
        Ride ride = getRideEntity(rideId);
        
        // Only leader can update the route
        if (!ride.getLeaderId().equals(userId)) {
            throw new RuntimeException("Only the leader can update the route");
        }
        
        ride.setRouteGeometry(request.getNewRouteGeoJson());
        if (request.getWaypoints() != null) {
            ride.setWaypoints(request.getWaypoints().stream()
                    .map(this::toWaypointMap)
                    .collect(Collectors.toList()));
        }
        ride = rideRepository.save(ride);

        return RideRouteUpdate.builder()
                .rideId(ride.getId())
                .newRouteGeoJson(ride.getRouteGeometry())
                .waypoints(request.getWaypoints())
                .updatedByUserId(userId)
                // TODO: fetch user name if needed
                .updatedAt(Instant.now())
                .build();
    }

    @Override
    @Transactional
    public RideResponse startRide(UUID rideId, UUID leaderId) {
        Ride ride = getRideEntity(rideId);
        if (!ride.getLeaderId().equals(leaderId)) {
            throw new RuntimeException("Only the leader can start the ride");
        }
        ride.setStatus("active");
        ride.setStartedAt(Instant.now());
        return RideResponse.from(rideRepository.save(ride));
    }

    @Override
    @Transactional
    public RideResponse endRide(UUID rideId, UUID leaderId) {
        Ride ride = getRideEntity(rideId);
        if (!ride.getLeaderId().equals(leaderId)) {
            throw new RuntimeException("Only the leader can end the ride");
        }
        ride.setStatus("completed");
        ride.setEndedAt(Instant.now());
        return RideResponse.from(rideRepository.save(ride));
    }

    @Override
    public List<RideMemberResponse> getActiveMembers(UUID rideId) {
        return rideMemberRepository.findByRideIdAndIsActiveTrue(rideId).stream()
                .map(RideMemberResponse::from)
                .collect(Collectors.toList());
    }

    @Override
    public boolean isMember(UUID rideId, UUID userId) {
        return rideMemberRepository.findByRideIdAndUserId(rideId, userId)
                .map(RideMember::isActive).orElse(false);
    }
    
    private Ride getRideEntity(UUID rideId) {
        return rideRepository.findById(rideId)
                .orElseThrow(() -> new RuntimeException("Ride not found"));
    }

    private Map<String, String> toWaypointMap(WaypointDto waypoint) {
        Map<String, String> map = new LinkedHashMap<>();
        if (waypoint.getId() != null) {
            map.put("id", waypoint.getId().toString());
        }
        map.put("latitude", Double.toString(waypoint.getLatitude()));
        map.put("longitude", Double.toString(waypoint.getLongitude()));
        if (waypoint.getName() != null) {
            map.put("name", waypoint.getName());
        }
        if (waypoint.getType() != null) {
            map.put("type", waypoint.getType());
        }
        map.put("orderIndex", Integer.toString(waypoint.getOrderIndex()));
        map.put("reached", Boolean.toString(waypoint.isReached()));
        return map;
    }
}
