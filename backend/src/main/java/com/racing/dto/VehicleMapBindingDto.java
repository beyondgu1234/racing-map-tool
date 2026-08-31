package com.racing.dto;

import java.util.List;

public class VehicleMapBindingDto {
    private Long vehicleId;
    private String vehicleName;
    private List<Long> mapIds;

    public Long getVehicleId() { return vehicleId; }
    public void setVehicleId(Long vehicleId) { this.vehicleId = vehicleId; }
    public String getVehicleName() { return vehicleName; }
    public void setVehicleName(String vehicleName) { this.vehicleName = vehicleName; }
    public List<Long> getMapIds() { return mapIds; }
    public void setMapIds(List<Long> mapIds) { this.mapIds = mapIds; }
}