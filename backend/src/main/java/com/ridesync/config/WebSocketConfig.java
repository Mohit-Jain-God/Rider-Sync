package com.ridesync.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import lombok.RequiredArgsConstructor;
import com.ridesync.security.JwtTokenProvider;
import com.ridesync.security.RideAccess;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.access.AccessDeniedException;
import java.util.List;
import java.util.Arrays;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketTransportRegistration;

@Configuration
@RequiredArgsConstructor
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    private final JwtTokenProvider tokens;
    private final RideAccess access;
    @Value("${app.security.allowed-origins:}") private String allowedOrigins;
    private static final Pattern DESTINATION = Pattern.compile("^/(app|topic)/ride/([0-9a-fA-F-]{36})/([a-z]+)$");
    private static final Set<String> SEND = Set.of("position", "chat", "sos", "hazards");
    private static final Set<String> SUBSCRIBE = Set.of("locations", "chat", "safety", "route", "status", "hazards", "events");

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor h = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (h == null || h.getCommand() == null) return message;
                StompCommand command = h.getCommand();
                if (command == StompCommand.CONNECT || command == StompCommand.STOMP) {
                    String header = h.getFirstNativeHeader("Authorization");
                    if (header == null || !header.startsWith("Bearer ")) throw new AccessDeniedException("Authentication required");
                    String token = header.substring(7);
                    String id = tokens.validateAndGetUserId(token);
                    if (id == null || h.getSessionAttributes() == null) throw new AccessDeniedException("Invalid access token");
                    h.setUser(new UsernamePasswordAuthenticationToken(id, null, List.of()));
                    h.getSessionAttributes().put("ridesyncAccessToken", token);
                    h.removeNativeHeader("Authorization");
                } else if (command == StompCommand.SEND || command == StompCommand.SUBSCRIBE) {
                    Object token = h.getSessionAttributes() == null ? null : h.getSessionAttributes().get("ridesyncAccessToken");
                    String id = token instanceof String value ? tokens.validateAndGetUserId(value) : null;
                    if (id == null || h.getUser() == null || !id.equals(h.getUser().getName())) {
                        throw new AccessDeniedException("Authentication required");
                    }
                    String destination = h.getDestination();
                    var match = DESTINATION.matcher(destination == null ? "" : destination);
                    if (!match.matches()) throw new AccessDeniedException("Destination denied");
                    boolean allowed = command == StompCommand.SEND
                        ? "app".equals(match.group(1)) && SEND.contains(match.group(3))
                        : "topic".equals(match.group(1)) && SUBSCRIBE.contains(match.group(3));
                    if (!allowed) throw new AccessDeniedException("Destination denied");
                    access.requireMember(match.group(2), h.getUser());
                } else if (command != StompCommand.DISCONNECT && command != StompCommand.UNSUBSCRIBE) {
                    throw new AccessDeniedException("Unsupported command");
                }
                return message;
            }
        });
    }


    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Simple in-memory broker for MVP (swap to Redis relay for multi-instance)
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOrigins(Arrays.stream(allowedOrigins.split(",")).map(String::trim).filter(v -> !v.isEmpty() && !v.equals("*")).toArray(String[]::new))
                .withSockJS();
    }

    @Override
    public void configureWebSocketTransport(WebSocketTransportRegistration reg) {
        reg.setMessageSizeLimit(64 * 1024)      // 64KB max message
           .setSendBufferSizeLimit(512 * 1024)   // 512KB send buffer
           .setSendTimeLimit(20_000);             // 20s send timeout
    }
}
