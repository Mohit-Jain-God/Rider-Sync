package com.ridesync.domain.chat.service;

import com.ridesync.domain.chat.dto.ChatMessageDto;
import com.ridesync.domain.chat.entity.ChatMessage;
import com.ridesync.domain.chat.repository.ChatRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import org.springframework.scheduling.annotation.Async;

@Service
@RequiredArgsConstructor
public class ChatServiceImpl implements ChatService {

    private final ChatRepository chatRepository;

    @Override
    @Transactional
    @Async("safetyThreadPool")
    public ChatMessageDto saveMessage(ChatMessageDto dto) {
        ChatMessage msg = ChatMessage.builder()
                .id(dto.getId() != null ? UUID.fromString(dto.getId()) : null)
                .rideId(UUID.fromString(dto.getRideId()))
                .senderId(dto.getSenderId() != null ? UUID.fromString(dto.getSenderId()) : null)
                .content(dto.getContent())
                .type(dto.getType() != null ? dto.getType() : "text")
                .metadata(dto.getMetadata())
                .build();
        return ChatMessageDto.from(chatRepository.save(msg));
    }

    @Override
    public List<ChatMessageDto> getRideMessages(UUID rideId) {
        return chatRepository.findByRideIdOrderBySentAtDesc(rideId)
            .stream()
            .map(ChatMessageDto::from)
            .toList();
    }
}
