package com.ridesync.domain.user.service;

import com.ridesync.domain.user.dto.request.UpdateProfileRequest;
import com.ridesync.domain.user.dto.response.UserProfileResponse;

import java.util.UUID;

public interface UserService {
    UserProfileResponse createUser(String phone, String name);
    UserProfileResponse findById(UUID id);
    UserProfileResponse findByPhone(String phone);
    UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request);
}
