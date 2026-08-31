package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class SeasonMap {
    private Integer id;
    private Integer seasonId;
    private Integer mapId;
    private Boolean isNewMap;
    private Integer newMapBonus;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // 关联字段
    private String seasonName;
    private String mapName;
    private String mapRegion;
}
