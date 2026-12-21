package com.ridesync.domain.safety.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "safety_events")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class SafetyEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    @JdbcTypeCode(SqlTypes.CHAR)
    private UUID id;

    @Column(name = "ride_id")
    @JdbcTypeCode(SqlTypes.CHAR)
    private UUID rideId;

    @Column(name = "user_id")
    @JdbcTypeCode(SqlTypes.CHAR)
    private UUID userId;

    @Column(nullable = false, length = 30)
    private String type; // sos, crash_detected, speed_violation, geofence_exit

    @Column(length = 10)
    @Builder.Default
    private String severity = "medium"; // low, medium, high, critical

    private Double lat;

    private Double lng;

    @Column(name = "speed_kmh")
    private BigDecimal speedKmh;

    @JdbcTypeCode(SqlTypes.JSON)
    private Object metadata;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "acknowledged_by")
    private List<UUID> acknowledgedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
