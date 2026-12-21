package com.ridesync.domain.ride;

import com.ridesync.common.response.ApiResponse;
import com.ridesync.domain.ride.dto.response.RideMemberResponse;
import com.ridesync.domain.ride.dto.response.RideResponse;
import com.ridesync.domain.ride.dto.request.CreateRideRequest;
import com.ridesync.domain.ride.dto.request.JoinRideRequest;
import com.ridesync.domain.ride.service.RideService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import com.ridesync.domain.ride.dto.response.RideRouteUpdate;
import com.ridesync.domain.ride.dto.request.UpdateRouteRequest;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/rides")
@RequiredArgsConstructor
public class RideController {

    private final RideService rideService;
    private final SimpMessagingTemplate messagingTemplate;

    @PostMapping
    public ResponseEntity<ApiResponse<RideResponse>> createRide(
            @RequestBody CreateRideRequest request,
            @AuthenticationPrincipal String userId) {
            
        RideResponse ride = rideService.createRide(
                request.getName(), 
                request.getSpeedLimit(), 
                UUID.fromString(userId), 
                request.getStartCoordinates(),
                request.getEndCoordinates(),
                request.getRouteGeometry(),
                request.getWaypoints()
        );
        return ResponseEntity.ok(ApiResponse.ok(ride));
    }

    @PostMapping("/join")
    public ResponseEntity<ApiResponse<Map<String, Object>>> joinRide(
            @RequestBody JoinRideRequest request,
            @AuthenticationPrincipal String userId) {
            
        RideMemberResponse member = rideService.joinRide(request.getInviteCode(), UUID.fromString(userId));
        RideResponse ride = rideService.findById(member.getRideId());
        
        return ResponseEntity.ok(ApiResponse.ok(Map.of("ride", ride, "member", member)));
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<RideResponse>> getRide(@PathVariable UUID id, @AuthenticationPrincipal String userId) {
        requireMembership(id, userId);
        return ResponseEntity.ok(ApiResponse.ok(rideService.findById(id)));
    }

    @GetMapping("/{id}/members")
    public ResponseEntity<ApiResponse<List<RideMemberResponse>>> getRideMembers(@PathVariable UUID id, @AuthenticationPrincipal String userId) {
        requireMembership(id, userId);
        List<RideMemberResponse> members = rideService.getActiveMembers(id);
        return ResponseEntity.ok(ApiResponse.ok(members));
    }
    
    @PostMapping("/{id}/start")
    public ResponseEntity<ApiResponse<RideResponse>> startRide(@PathVariable UUID id, @AuthenticationPrincipal String userId) {
        RideResponse ride = rideService.startRide(id, UUID.fromString(userId));
        messagingTemplate.convertAndSend("/topic/ride/" + id + "/status", ride);
        return ResponseEntity.ok(ApiResponse.ok(ride));
    }
    
    @PostMapping("/{id}/end")
    public ResponseEntity<ApiResponse<RideResponse>> endRide(@PathVariable UUID id, @AuthenticationPrincipal String userId) {
        RideResponse ride = rideService.endRide(id, UUID.fromString(userId));
        messagingTemplate.convertAndSend("/topic/ride/" + id + "/status", ride);
        return ResponseEntity.ok(ApiResponse.ok(ride));
    }

    @PutMapping("/{id}/route")
    public ResponseEntity<ApiResponse<RideRouteUpdate>> updateRoute(
            @PathVariable UUID id,
            @RequestBody UpdateRouteRequest request,
            @AuthenticationPrincipal String userId) {
            
        RideRouteUpdate update = rideService.updateRoute(id, UUID.fromString(userId), request);
        messagingTemplate.convertAndSend("/topic/ride/" + id + "/route", update);
        return ResponseEntity.ok(ApiResponse.ok(update));
    }

    private void requireMembership(UUID rideId, String userId) {
        if (userId == null || !rideService.isMember(rideId, UUID.fromString(userId))) {
            throw new org.springframework.security.access.AccessDeniedException("Ride membership required");
        }
    }
}
