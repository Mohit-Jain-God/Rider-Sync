package com.ridesync.domain.chat.service;

import com.ridesync.domain.chat.dto.ChatMessageDto;
import com.ridesync.domain.chat.entity.ChatMessage;

import java.util.List;
import java.util.UUID;

public interface ChatService {
    ChatMessageDto saveMessage(ChatMessageDto dto);
    List<ChatMessageDto> getRideMessages(UUID rideId);
}
