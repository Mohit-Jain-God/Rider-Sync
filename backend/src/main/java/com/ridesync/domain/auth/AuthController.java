package com.ridesync.domain.auth;

import com.ridesync.common.response.ApiResponse;
import com.ridesync.domain.user.entity.User;
import com.ridesync.domain.user.service.UserService;
import com.ridesync.security.JwtTokenProvider;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;
    private final JwtTokenProvider jwtTokenProvider;

    @Value("${app.security.dev-otp-enabled:false}") private boolean devOtpEnabled;
    @Value("${app.security.dev-otp:}") private String devOtp;

    private void requireDevAuth(String phone) {
        if (!devOtpEnabled || !devOtp.matches("[0-9]{6}")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "OTP provider not configured");
        }
        if (phone == null || !phone.matches("\\+?[0-9]{10,15}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid phone number");
        }
    }

    @GetMapping("/health")
    public ApiResponse<String> health() {
        return ApiResponse.ok("Backend is healthy and reachable on Port 8082");
    }

    @PostMapping("/send-otp")
    public ApiResponse<?> sendOtp(@RequestBody OtpRequest request) {
        requireDevAuth(request.getPhone());
        return ApiResponse.ok(Map.of("message", "Local development authentication enabled"));
    }

    @PostMapping("/verify-otp")
    public ApiResponse<?> verifyOtp(@RequestBody OtpVerifyRequest request) {
        requireDevAuth(request.getPhone());
        if (request.getOtp() == null || !MessageDigest.isEqual(devOtp.getBytes(StandardCharsets.UTF_8), request.getOtp().getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid OTP");
        }
        com.ridesync.domain.user.dto.response.UserProfileResponse user;
        try {
            user = userService.findByPhone(request.getPhone());
        } catch (RuntimeException e) {
            user = userService.createUser(request.getPhone(), request.getName() != null ? request.getName()
                    : "Rider " + request.getPhone().substring(request.getPhone().length() - 4));
        }

        String accessToken = jwtTokenProvider.generateAccessToken(user.getId());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());

        return ApiResponse.ok(Map.of(
                "accessToken", accessToken,
                "refreshToken", refreshToken,
                "user", user));
    }

    @PostMapping("/refresh")
    public ApiResponse<?> refreshTokens(@RequestBody RefreshRequest request) {
        String userId = jwtTokenProvider.validateRefreshToken(request.getRefreshToken());
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh token");
        }

        // Generate new access token
        String accessToken = jwtTokenProvider.generateAccessToken(java.util.UUID.fromString(userId));
        return ApiResponse.ok(Map.of("accessToken", accessToken));
    }

    @Data
    static class OtpRequest {
        private String phone;
    }

    @Data
    static class OtpVerifyRequest {
        private String phone;
        private String otp;
        private String name;
    }

    @Data
    static class RefreshRequest {
        private String refreshToken;
    }
}
