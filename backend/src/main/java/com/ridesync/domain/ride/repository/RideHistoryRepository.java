package com.ridesync.domain.ride.repository;

import com.ridesync.domain.ride.entity.RideHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RideHistoryRepository extends JpaRepository<RideHistory, String> {
}
