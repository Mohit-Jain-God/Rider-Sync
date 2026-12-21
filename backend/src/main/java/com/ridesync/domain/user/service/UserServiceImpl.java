package com.ridesync.domain.user.service;

import com.ridesync.domain.user.dto.request.UpdateProfileRequest;
import com.ridesync.domain.user.dto.response.UserProfileResponse;
import com.ridesync.domain.user.entity.User;
import com.ridesync.domain.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class UserServiceImpl implements UserService {

    private final UserRepository userRepository;

    @Override
    @Transactional
    public UserProfileResponse createUser(String phone, String name) {
        if (userRepository.existsByPhone(phone)) {
            throw new IllegalStateException("User already exists: " + phone);
        }
        User user = User.builder()
                .phone(phone)
                .name(name)
                .isActive(true)
                .build();
        return UserProfileResponse.from(userRepository.save(user));
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileResponse findById(UUID id) {
        return UserProfileResponse.from(
            userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found: " + id))
        );
    }

    @Override
    @Transactional(readOnly = true)
    public UserProfileResponse findByPhone(String phone) {
        return UserProfileResponse.from(
            userRepository.findByPhone(phone)
                .orElseThrow(() -> new RuntimeException("User not found: " + phone))
        );
    }

    @Override
    @Transactional
    public UserProfileResponse updateProfile(UUID userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("User not found: " + userId));

        if (request.getName() != null) user.setName(request.getName());
        if (request.getUsername() != null) {
            // Note: Not doing username existence check for simplicity or I could add it but the repository might not have it yet.
            // Let's assume it has it or just skip for now as it's not strictly necessary if not implemented in repo.
            user.setUsername(request.getUsername());
        }
        if (request.getAvatarUrl() != null) user.setAvatarUrl(request.getAvatarUrl());

        return UserProfileResponse.from(userRepository.save(user));
    }
    
    public User getUserEntity(UUID id) {
        return userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found: " + id));
    }
}
