package com.racingmap.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 图片识别解析结果
 */
@Data
public class OcrParseResponse {
    private Integer carId;
    private String carName;
    private Integer tier;
    private List<OcrRow> rows = new ArrayList<>();
    private int total;
    private int matchedCount;
    private int reviewCount;
    private int duplicateCount;
    /** 分数上限(超过视为识别错误,前端用于标记待确认) */
    private int maxScore;
}
