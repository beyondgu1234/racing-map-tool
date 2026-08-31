package com.racing.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public class IntersectionRequest {

    @NotNull(message = "赛季ID不能为空")
    private Long seasonId;

    @NotEmpty(message = "至少选择一辆车")
    private List<Long> vehicleIds;

    public Long getSeasonId() { return seasonId; }
    public void setSeasonId(Long seasonId) { this.seasonId = seasonId; }
    public List<Long> getVehicleIds() { return vehicleIds; }
    public void setVehicleIds(List<Long> vehicleIds) { this.vehicleIds = vehicleIds; }
}