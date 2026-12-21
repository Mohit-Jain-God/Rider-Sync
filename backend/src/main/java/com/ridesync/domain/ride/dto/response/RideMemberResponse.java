package com.ridesync.domain.ride.dto.response;

import com.ridesync.domain.ride.entity.RideMember;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
public class RideMemberResponse {
    private UUID id;
    private UUID rideId;
    private UUID userId;
    private String role;
    private boolean isActive;
    private Instant joinedAt;
    private Instant leftAt;

    public static RideMemberResponse from(RideMember member) {
        if (member == null) {
            return null;
        }
        return RideMemberResponse.builder()
                .id(member.getId())
                .rideId(member.getRideId())
                .userId(member.getUserId())
                .role(member.getRole())
                .isActive(member.isActive())
                .joinedAt(member.getJoinedAt())
                .leftAt(member.getLeftAt())
                .build();
    }
}
