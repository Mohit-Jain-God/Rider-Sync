package com.ridesync.domain.ride.repository;

import com.ridesync.domain.ride.entity.Ride;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RideRepository extends JpaRepository<Ride, UUID> {
    Optional<Ride> findByInviteCode(String inviteCode);
    List<Ride> findByStatusIn(List<String> statuses);
}
