package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class ScoreType {
    private Integer id;
    private String name;
    private Integer scoreValue;
    private String color;
    private Boolean isHighScore;
    private Integer sortOrder;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}