package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class Setting {
    private Integer id;
    private String settingKey;
    private String settingValue;
    private String description;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
