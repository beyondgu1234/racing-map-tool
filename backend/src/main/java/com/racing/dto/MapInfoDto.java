package com.racing.dto;

public class MapInfoDto {
    private Long id;
    private String name;
    private Long seasonId;
    private Long regionId;
    private Boolean isBigPoint;

    public MapInfoDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public Long getSeasonId() { return seasonId; }
    public void setSeasonId(Long seasonId) { this.seasonId = seasonId; }
    public Long getRegionId() { return regionId; }
    public void setRegionId(Long regionId) { this.regionId = regionId; }
    public Boolean getIsBigPoint() { return isBigPoint; }
    public void setIsBigPoint(Boolean isBigPoint) { this.isBigPoint = isBigPoint; }
}