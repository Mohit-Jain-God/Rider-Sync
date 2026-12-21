package com.ridesync.domain.location.repository;

import com.ridesync.domain.location.entity.LocationEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface LocationRepository extends JpaRepository<LocationEvent, Long> {
}
