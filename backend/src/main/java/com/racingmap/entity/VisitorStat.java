package com.racingmap.entity;

import lombok.Data;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
public class VisitorStat {
    private Integer id;
    private LocalDate statDate;
    private Long pv;
    private Long uv;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
