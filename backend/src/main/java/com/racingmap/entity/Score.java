package com.racingmap.entity;

import lombok.Data;
import java.time.LocalDateTime;

@Data
public class Score {
    private Integer id;
    private Integer carId;
    private Integer mapId;
    private Integer tier;
    private Integer scoreTypeId;
    private Double bestLapTime;
    private Integer bestScore;
    private String comment;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    // 关联字段
    private String carName;
    private String mapName;
    private String mapRegion;
    private String groupName;
    private String scoreTypeName;
    private Integer scoreValue;
    private String scoreTypeColor;
    private Boolean isHighScore;

    // 分数计算字段
    private Boolean isNewMap;
    private Integer newMapBonus;
    private Boolean fromFullTier; // true=该阶无数据,回退展示满阶数据
    private Integer queryTier; // 查询时的阶数(用于组队统计归属)
}
