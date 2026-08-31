package com.racingmap.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 单张图片中解析出的一行「地图名 + 分数」
 */
@Data
public class OcrRow {

    /** 来源图片文件名 */
    private String fileName;
    /** OCR 原始行文本 */
    private String rawLine;
    /** 解析出的地图名(可能截断或含识别误差) */
    private String mapText;
    /** 解析出的分数 */
    private Integer score;
    /** 分数非三位数(100-999),需要人工确认 */
    private boolean scoreNeedsReview;

    /** 是否自动匹配到数据库中的地图 */
    private boolean matched;
    /** 匹配到的地图 id */
    private Integer mapId;
    /** 匹配到的地图名称 */
    private String mapName;
    /** 匹配到的地图区域 */
    private String mapRegion;
    /** 匹配置信度 0-1 */
    private double confidence;
    /** 候选地图(供人工确认),按相似度从高到低 */
    private List<MapCandidate> candidates = new ArrayList<>();

    /** 是否与其它行重复(同一地图保留最高分,重复行不参与导入/导出) */
    private boolean duplicate;
    /** 重复组中保留的最高分(仅展示) */
    private Integer keepScore;
    /** 是否为禁图界面的空位格子(如「放弃禁用」),展示时占位但不作为地图 */
    private boolean emptySlot;

    @Data
    public static class MapCandidate {
        private Integer id;
        private String name;
        private String region;
        private double score;
    }
}
