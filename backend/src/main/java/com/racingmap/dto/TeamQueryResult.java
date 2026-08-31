package com.racingmap.dto;

import com.racingmap.entity.Score;
import lombok.Data;

import java.util.List;

@Data
public class TeamQueryResult {
    private List<Score> intersection;
    private List<BanSuggestion> banSuggestions;
    private List<MemberSummary> members;
}
