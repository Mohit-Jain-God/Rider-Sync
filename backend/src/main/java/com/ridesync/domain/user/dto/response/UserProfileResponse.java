package com.ridesync.domain.user.dto.response;

import com.ridesync.domain.user.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class UserProfileResponse {
    private UUID id;
    private String phone;
    private String name;
    private String username;
    private String avatarUrl;
    private Instant createdAt;

    public static UserProfileResponse from(User user) {
        return UserProfileResponse.builder()
            .id(user.getId())
            .phone(user.getPhone())
            .name(user.getName())
            .username(user.getUsername())
            .avatarUrl(user.getAvatarUrl())
            .createdAt(user.getCreatedAt())
            .build();
    }
}
