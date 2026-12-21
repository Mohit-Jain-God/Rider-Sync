package com.ridesync.common.util;

import java.security.SecureRandom;

/**
 * Generates human-readable invite codes (no ambiguous chars like 0/O, 1/I/L).
 */
public final class RideCodeGenerator {

    private static final String CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private RideCodeGenerator() {}

    public static String generate(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(CHARS.charAt(RANDOM.nextInt(CHARS.length())));
        }
        return sb.toString();
    }

    public static String generate() {
        return generate(6);
    }
}
