package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class ContentItem {
    private Integer id;
    private String type;
    private String title;
    private String content;
    private Boolean isEnabled;
    private Integer sortOrder;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
