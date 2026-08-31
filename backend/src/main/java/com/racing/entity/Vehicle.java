package com.racing.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import jakarta.persistence.*;

@Entity
@Table(name = "vehicle")
@TableName("vehicle")
public class Vehicle {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @TableId(type = IdType.AUTO)
    private Long id;

    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private GroupType groupType;

    @Column(nullable = false)
    private Integer ecuMin = 0;

    @Column(nullable = false)
    private Integer ecuMax = 5;

    @Column(length = 500)
    private String iconUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private VehicleStatus status = VehicleStatus.ENABLED;

    public enum GroupType {
        EXTREME, PERFORMANCE, SPORT
    }

    public enum VehicleStatus {
        ENABLED, DISABLED
    }

    public Vehicle() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public GroupType getGroupType() { return groupType; }
    public void setGroupType(GroupType groupType) { this.groupType = groupType; }
    public Integer getEcuMin() { return ecuMin; }
    public void setEcuMin(Integer ecuMin) { this.ecuMin = ecuMin; }
    public Integer getEcuMax() { return ecuMax; }
    public void setEcuMax(Integer ecuMax) { this.ecuMax = ecuMax; }
    public String getIconUrl() { return iconUrl; }
    public void setIconUrl(String iconUrl) { this.iconUrl = iconUrl; }
    public VehicleStatus getStatus() { return status; }
    public void setStatus(VehicleStatus status) { this.status = status; }
}
