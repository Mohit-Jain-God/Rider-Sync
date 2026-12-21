package com.ridesync.domain.ride.repository;

import com.ridesync.domain.ride.entity.RideMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RideMemberRepository extends JpaRepository<RideMember, UUID> {
    List<RideMember> findByRideIdAndIsActiveTrue(UUID rideId);
    Optional<RideMember> findByRideIdAndUserId(UUID rideId, UUID userId);
    boolean existsByRideIdAndUserId(UUID rideId, UUID userId);
    List<RideMember> findByUserIdAndIsActiveTrue(UUID userId);

    @Query("SELECT rm FROM RideMember rm WHERE rm.userId = :userId ORDER BY rm.joinedAt DESC")
    List<RideMember> findAllByUserId(UUID userId);
}
