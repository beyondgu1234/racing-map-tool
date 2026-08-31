package com.racing.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import jakarta.persistence.*;

@Entity
@Table(name = "vehicle_big_map",
       uniqueConstraints = @UniqueConstraint(columnNames = {"vehicle_id", "season_id", "map_id"}))
@TableName("vehicle_big_map")
public class VehicleBigMap {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @TableId(type = IdType.AUTO)
    private Long id;

    @Column(nullable = false)
    private Long vehicleId;

    @Column(nullable = false)
    private Long seasonId;

    @Column(nullable = false)
    private Long mapId;

    public VehicleBigMap() {}

    public VehicleBigMap(Long vehicleId, Long seasonId, Long mapId) {
        this.vehicleId = vehicleId;
        this.seasonId = seasonId;
        this.mapId = mapId;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getVehicleId() { return vehicleId; }
    public void setVehicleId(Long vehicleId) { this.vehicleId = vehicleId; }
    public Long getSeasonId() { return seasonId; }
    public void setSeasonId(Long seasonId) { this.seasonId = seasonId; }
    public Long getMapId() { return mapId; }
    public void setMapId(Long mapId) { this.mapId = mapId; }
}