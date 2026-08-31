package com.racingmap.dto;

import lombok.Data;

import java.util.ArrayList;
import java.util.List;

@Data
public class OcrImportRequest {
    private Integer carId;
    private Integer tier = 5;
    private List<OcrImportItem> items = new ArrayList<>();
}
