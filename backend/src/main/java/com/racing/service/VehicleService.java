package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.MapInfoDto;
import com.racing.dto.VehicleDto;
import com.racing.entity.MapInfo;
import com.racing.entity.Vehicle;
import com.racing.entity.Vehicle.GroupType;
import com.racing.entity.Vehicle.VehicleStatus;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.MapInfoMapper;
import com.racing.mapper.VehicleBigMapMapper;
import com.racing.mapper.VehicleMapper;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class VehicleService {

    private final VehicleMapper vehicleMapper;
    private final VehicleBigMapMapper bindingMapper;
    private final MapInfoMapper mapInfoMapper;

    public VehicleService(VehicleMapper vehicleMapper,
                          VehicleBigMapMapper bindingMapper,
                          MapInfoMapper mapInfoMapper) {
        this.vehicleMapper = vehicleMapper;
        this.bindingMapper = bindingMapper;
        this.mapInfoMapper = mapInfoMapper;
    }

    public List<VehicleDto> getVehiclesByGroup(String groupType, String status) {
        GroupType gt = GroupType.valueOf(groupType.toUpperCase());
        VehicleStatus vs = VehicleStatus.valueOf(status.toUpperCase());
        return vehicleMapper.selectList(
                new LambdaQueryWrapper<Vehicle>()
                        .eq(Vehicle::getGroupType, gt)
                        .eq(Vehicle::getStatus, vs)).stream()
                .map(this::toDto)
                .toList();
    }

    public List<VehicleDto> getAllEnabledVehicles() {
        return vehicleMapper.selectList(
                new LambdaQueryWrapper<Vehicle>().eq(Vehicle::getStatus, VehicleStatus.ENABLED)).stream()
                .map(this::toDto)
                .toList();
    }

    public VehicleDto getVehicleById(Long id) {
        Vehicle v = vehicleMapper.selectById(id);
        if (v == null) {
            throw new RuntimeException("Vehicle not found: " + id);
        }
        return toDto(v);
    }

    public List<MapInfoDto> getBigMapsForVehicle(Long vehicleId, Long seasonId) {
        List<Long> mapIds = bindingMapper.selectList(
                new LambdaQueryWrapper<VehicleBigMap>()
                        .eq(VehicleBigMap::getSeasonId, seasonId)
                        .eq(VehicleBigMap::getVehicleId, vehicleId))
                .stream().map(VehicleBigMap::getMapId).toList();
        return mapInfoMapper.selectBatchIds(mapIds).stream()
                .map(this::mapToDto)
                .toList();
    }

    public MapInfoDto mapToDto(MapInfo m) {
        MapInfoDto dto = new MapInfoDto();
        dto.setId(m.getId());
        dto.setName(m.getName());
        dto.setSeasonId(m.getSeasonId());
        dto.setRegionId(m.getRegionId());
        dto.setIsBigPoint(m.getIsBigPoint());
        return dto;
    }

    public VehicleDto toDto(Vehicle v) {
        VehicleDto dto = new VehicleDto();
        dto.setId(v.getId());
        dto.setName(v.getName());
        dto.setGroupType(v.getGroupType().name());
        dto.setEcuMin(v.getEcuMin());
        dto.setEcuMax(v.getEcuMax());
        dto.setIconUrl(v.getIconUrl());
        dto.setStatus(v.getStatus().name());
        return dto;
    }
}
