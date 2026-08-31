package com.racingmap.dto;

import lombok.Data;

import java.util.List;

@Data
public class BatchScoreTypeRequest {
    private List<Integer> ids;
    private Integer scoreTypeId;
}
