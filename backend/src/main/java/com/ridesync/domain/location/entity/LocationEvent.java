package com.ridesync.domain.location.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "location_events")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class LocationEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ride_id")
    @JdbcTypeCode(SqlTypes.CHAR)
    private UUID rideId;

    @Column(name = "user_id")
    @JdbcTypeCode(SqlTypes.CHAR)
    private UUID userId;

    @Column(nullable = false)
    private double lat;

    @Column(nullable = false)
    private double lng;

    @Column(name = "speed_kmh")
    private BigDecimal speedKmh;

    private BigDecimal heading;

    @Column(name = "accuracy_m")
    private BigDecimal accuracyM;

    @Column(name = "altitude_m")
    private BigDecimal altitudeM;

    @Column(name = "recorded_at", nullable = false)
    private Instant recordedAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;
}
