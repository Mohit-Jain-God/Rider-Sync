package com.ridesync.domain.user.dto.request;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data @NoArgsConstructor @AllArgsConstructor
public class UpdateProfileRequest {
    @Size(min = 2, max = 60)
    private String name;
    
    @Pattern(regexp = "^[a-z0-9_]{3,30}$", message = "Username: 3-30 chars, a-z, 0-9, underscore only")
    private String username;
    
    @Size(max = 500)
    private String avatarUrl;
}
