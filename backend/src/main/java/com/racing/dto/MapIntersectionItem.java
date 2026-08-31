package com.racing.dto;

import java.util.List;

public class MapIntersectionItem {
    private Long mapId;
    private String mapName;
    private List<Long> vehicleIds;
    private boolean intersection;
    private int vehicleCount;

    public MapIntersectionItem() {}

    public MapIntersectionItem(Long mapId, String mapName, List<Long> vehicleIds,
                                boolean intersection, int vehicleCount) {
        this.mapId = mapId;
        this.mapName = mapName;
        this.vehicleIds = vehicleIds;
        this.intersection = intersection;
        this.vehicleCount = vehicleCount;
    }

    public Long getMapId() { return mapId; }
    public void setMapId(Long mapId) { this.mapId = mapId; }
    public String getMapName() { return mapName; }
    public void setMapName(String mapName) { this.mapName = mapName; }
    public List<Long> getVehicleIds() { return vehicleIds; }
    public void setVehicleIds(List<Long> vehicleIds) { this.vehicleIds = vehicleIds; }
    public boolean isIntersection() { return intersection; }
    public void setIntersection(boolean intersection) { this.intersection = intersection; }
    public int getVehicleCount() { return vehicleCount; }
    public void setVehicleCount(int vehicleCount) { this.vehicleCount = vehicleCount; }
}