package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class Car {
    private Integer id;
    private String name;
    private Integer groupId;
    private String brand;
    private Integer strength;
    private Integer popularity;
    private String imageUrl;
    private String description;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // 关联字段
    private String groupName;
}
