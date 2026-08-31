package com.racingmap.dto;

import lombok.Data;

import java.util.List;
import java.util.Map;

@Data
public class ImportRequest {
    private String type;
    private List<Map<String, Object>> data;
}
