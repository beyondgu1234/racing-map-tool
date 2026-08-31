package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class AdminUser {
    private Integer id;
    private String username;
    private String passwordHash;
    private String token;
    private LocalDateTime tokenExpireAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
