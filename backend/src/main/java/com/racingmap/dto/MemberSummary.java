package com.racingmap.dto;

import com.racingmap.entity.Score;
import lombok.Data;

import java.util.List;

@Data
public class MemberSummary {
    private Integer index;
    private Integer carId;
    private Integer tier;
    private String carName;
    private String groupName;
    private Integer highScoreMapCount;
    private List<Score> highScores;
}
