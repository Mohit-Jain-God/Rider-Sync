package com.ridesync.security;

import com.ridesync.domain.ride.repository.RideMemberRepository;
import com.ridesync.domain.ride.entity.RideMember;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;
import java.security.Principal;
import java.util.UUID;

@Component
@RequiredArgsConstructor
public class RideAccess {
    private final RideMemberRepository members;

    public RideMember requireMember(String rideId, Principal principal) {
        if (principal == null) throw new AccessDeniedException("Authentication required");
        try {
            return members.findByRideIdAndUserId(UUID.fromString(rideId), UUID.fromString(principal.getName()))
                    .filter(RideMember::isActive)
                    .orElseThrow(() -> new AccessDeniedException("Ride membership required"));
        } catch (IllegalArgumentException ex) {
            throw new AccessDeniedException("Invalid ride or user");
        }
    }
}
