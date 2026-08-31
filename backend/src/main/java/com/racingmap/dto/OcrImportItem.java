package com.racingmap.dto;

import lombok.Data;

/**
 * 图片识别后确认要导入/导出的一条评分
 */
@Data
public class OcrImportItem {
    private Integer mapId;
    private Integer score;
    private String comment;
}
