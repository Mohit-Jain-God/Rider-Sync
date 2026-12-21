package com.ridesync.security;

import org.junit.jupiter.api.Test;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

class JwtTokenProviderTest {
    private final JwtTokenProvider provider = new JwtTokenProvider("test-only-signing-material-not-a-production-secret-12345", 60_000, 120_000);
    @Test void accessAndRefreshTokensAreNotInterchangeable() {
        UUID id = UUID.randomUUID();
        String access = provider.generateAccessToken(id);
        String refresh = provider.generateRefreshToken(id);
        assertEquals(id.toString(), provider.validateAndGetUserId(access));
        assertNull(provider.validateAndGetUserId(refresh));
        assertEquals(id.toString(), provider.validateRefreshToken(refresh));
        assertNull(provider.validateRefreshToken(access));
    }
    @Test void rejectsMalformedAndDifferentSigningKeys() {
        assertNull(provider.validateAndGetUserId("not-a-jwt"));
        JwtTokenProvider other = new JwtTokenProvider("different-test-only-signing-material-never-deploy-6789", 60_000, 120_000);
        assertNull(other.validateAndGetUserId(provider.generateAccessToken(UUID.randomUUID())));
    }
}
