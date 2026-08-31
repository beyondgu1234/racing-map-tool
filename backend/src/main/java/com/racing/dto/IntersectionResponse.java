package com.racing.dto;

import java.util.List;

public class IntersectionResponse {
    private List<MapIntersectionItem> maps;
    private int unionCount;
    private int intersectionCount;
    private boolean hasEmptyVehicle;
    private String warningMessage;

    public List<MapIntersectionItem> getMaps() { return maps; }
    public void setMaps(List<MapIntersectionItem> maps) { this.maps = maps; }
    public int getUnionCount() { return unionCount; }
    public void setUnionCount(int unionCount) { this.unionCount = unionCount; }
    public int getIntersectionCount() { return intersectionCount; }
    public void setIntersectionCount(int intersectionCount) { this.intersectionCount = intersectionCount; }
    public boolean isHasEmptyVehicle() { return hasEmptyVehicle; }
    public void setHasEmptyVehicle(boolean hasEmptyVehicle) { this.hasEmptyVehicle = hasEmptyVehicle; }
    public String getWarningMessage() { return warningMessage; }
    public void setWarningMessage(String warningMessage) { this.warningMessage = warningMessage; }
}