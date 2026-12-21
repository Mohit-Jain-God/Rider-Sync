package com.ridesync.domain.chat.repository;

import com.ridesync.domain.chat.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ChatRepository extends JpaRepository<ChatMessage, UUID> {
    List<ChatMessage> findByRideIdOrderBySentAtDesc(UUID rideId);
}
