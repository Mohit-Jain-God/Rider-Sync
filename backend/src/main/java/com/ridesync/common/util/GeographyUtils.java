package com.ridesync.common.util;

/**
 * Geospatial math utilities. All angles in degrees, distances in metres.
 */
public final class GeographyUtils {

    private static final double EARTH_RADIUS_M = 6_371_000.0;

    private GeographyUtils() {}

    /**
     * Haversine distance between two GPS points in metres.
     */
    public static double haversineMetres(double lat1, double lng1,
                                          double lat2, double lng2) {
        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double dPhi = Math.toRadians(lat2 - lat1);
        double dLambda = Math.toRadians(lng2 - lng1);

        double a = Math.sin(dPhi / 2) * Math.sin(dPhi / 2)
                 + Math.cos(phi1) * Math.cos(phi2)
                 * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);

        return EARTH_RADIUS_M * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    /**
     * Initial bearing from point 1 to point 2, in degrees (0-360).
     */
    public static double bearingDegrees(double lat1, double lng1,
                                         double lat2, double lng2) {
        double phi1 = Math.toRadians(lat1);
        double phi2 = Math.toRadians(lat2);
        double dLambda = Math.toRadians(lng2 - lng1);

        double y = Math.sin(dLambda) * Math.cos(phi2);
        double x = Math.cos(phi1) * Math.sin(phi2)
                 - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);

        double bearing = Math.toDegrees(Math.atan2(y, x));
        return (bearing + 360) % 360;
    }

    /**
     * Check if speed is plausible (< 250 km/h for motorcycles).
     */
    public static boolean isPlausibleSpeed(double speedKmh) {
        return speedKmh >= 0 && speedKmh < 250;
    }

    /**
     * Check if coordinates are valid.
     */
    public static boolean areValidCoordinates(double lat, double lng) {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }
}
