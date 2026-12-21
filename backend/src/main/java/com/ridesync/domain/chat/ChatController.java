package com.ridesync.domain.chat;

import com.ridesync.domain.chat.dto.ChatMessageDto;
import com.ridesync.domain.chat.service.ChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.UUID;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatController {

    private final ChatService chatService;
    private final com.ridesync.security.RideAccess rideAccess;
    private final com.ridesync.domain.user.service.UserService userService;
    private final SimpMessagingTemplate messagingTemplate;

    @MessageMapping("/ride/{rideId}/chat")
    public void handleChatMessage(
            @DestinationVariable String rideId,
            @Payload ChatMessageDto msg,
            Principal principal) {
            
        msg.setRideId(rideId);
        rideAccess.requireMember(rideId, principal);
        msg.setSenderId(principal.getName());
        msg.setSenderName(userService.findById(UUID.fromString(principal.getName())).getName());
        if (msg.getContent() == null || msg.getContent().isBlank() || msg.getContent().length() > 2000) return;
        msg.setType("text");
        
        if (msg.getId() == null) {
            msg.setId(UUID.randomUUID().toString());
        }
        
        msg.setSentAt(java.time.Instant.now());

        // Fan-out FIRST — never wait for DB write
        messagingTemplate.convertAndSend("/topic/ride/" + rideId + "/chat", msg);

        // Async DB save — does NOT block the real-time thread (ADR)
        chatService.saveMessage(msg);
    }
}
