package com.racingmap.dto;

import com.racingmap.entity.Score;
import lombok.Data;

import java.util.List;

@Data
public class BanSuggestion {
    private Integer mapId;
    private String mapName;
    private Double avgScoreValue;
    private List<Score> entries;
}
