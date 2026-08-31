package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class GameMap {
    private Integer id;
    private String name;
    private String region;
    private String description;
    private String imageUrl;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
