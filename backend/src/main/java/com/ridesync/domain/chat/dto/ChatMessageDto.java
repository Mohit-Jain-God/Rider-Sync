package com.ridesync.domain.chat.dto;

import com.ridesync.domain.chat.entity.ChatMessage;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessageDto {
    private String id;
    private String rideId;
    private String senderId;
    private String senderName;
    private String content;
    private String type; // text | quick_broadcast | sos | system
    private Object metadata;
    private Instant sentAt;

    public static ChatMessageDto from(ChatMessage msg) {
        return ChatMessageDto.builder()
                .id(msg.getId() != null ? msg.getId().toString() : null)
                .rideId(msg.getRideId() != null ? msg.getRideId().toString() : null)
                .senderId(msg.getSenderId() != null ? msg.getSenderId().toString() : null)
                // userName mapping omitted since entity doesn't have it explicitly stored, or
                // if it's set by logic later
                .content(msg.getContent())
                .type(msg.getType())
                .metadata(msg.getMetadata())
                .sentAt(msg.getSentAt())
                .build();
    }
}
