package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class CarGroup {
    private Integer id;
    private String name;
    private String description;
    private Integer sortOrder;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}