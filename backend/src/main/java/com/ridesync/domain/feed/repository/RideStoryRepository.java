package com.ridesync.domain.feed.repository;

import com.ridesync.domain.feed.entity.RideStory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

@Repository
public interface RideStoryRepository extends JpaRepository<RideStory, String> {
    // Supports pagination out of the box
    Page<RideStory> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
