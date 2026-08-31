package com.racingmap.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 排位禁图界面截图识别结果:识别出的地图 + 各队员评分类型 + 是否需要 ban
 */
@Data
public class BanOcrResponse {
    private List<BanMap> maps = new ArrayList<>();
    private int total;
    private int bannedCount;

    @Data
    public static class BanMap {
        private String rawText;
        private Integer mapId;
        private String mapName;
        private String mapRegion;
        private double confidence;
        /** 存在近似候选,未自动确认(需人工留意) */
        private boolean uncertain;
        /** 禁图界面的空位格子(如「放弃禁用」),前端展示为空位占位 */
        private boolean emptySlot;
        /** 是否建议禁用(全员该图为劣势图) */
        private boolean ban;
        private String banReason;
        private List<Member> members = new ArrayList<>();
    }

    @Data
    public static class Member {
        private int index;
        private String carName;
        private Integer tier;
        private String scoreTypeName;
        private Integer scoreValue;
        private Integer bestScore;
        private boolean fromFullTier;
        private boolean noData;
    }
}
