package com.ridesync.domain.ride.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import java.time.Instant;

@Entity
@Table(name = "ride_history")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RideHistory {
    @Id
    @Column(length = 36)
    private String id;

    @Column(name = "leader_id")
    private String leaderId;

    @Column(name = "total_distance_km")
    private double totalDistance;

    @Column(name = "duration_seconds")
    private long duration;

    @Column(name = "geo_json_route", columnDefinition = "TEXT")
    private String geoJsonRoute;

    @Column(name = "completed_at")
    private Instant timestamp;

    @Column(name = "auto_closed")
    private boolean autoClosed;
}
