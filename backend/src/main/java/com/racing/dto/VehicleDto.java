package com.racing.dto;

public class VehicleDto {
    private Long id;
    private String name;
    private String groupType;
    private Integer ecuMin;
    private Integer ecuMax;
    private String iconUrl;
    private String status;

    public VehicleDto() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getGroupType() { return groupType; }
    public void setGroupType(String groupType) { this.groupType = groupType; }
    public Integer getEcuMin() { return ecuMin; }
    public void setEcuMin(Integer ecuMin) { this.ecuMin = ecuMin; }
    public Integer getEcuMax() { return ecuMax; }
    public void setEcuMax(Integer ecuMax) { this.ecuMax = ecuMax; }
    public String getIconUrl() { return iconUrl; }
    public void setIconUrl(String iconUrl) { this.iconUrl = iconUrl; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}