package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.VehicleDto;
import com.racing.entity.Vehicle;
import com.racing.entity.Vehicle.GroupType;
import com.racing.entity.Vehicle.VehicleStatus;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.VehicleBigMapMapper;
import com.racing.mapper.VehicleMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminVehicleService {

    private final VehicleMapper vehicleMapper;
    private final VehicleBigMapMapper bindingMapper;
    private final VehicleService vehicleService;

    public AdminVehicleService(VehicleMapper vehicleMapper,
                                VehicleBigMapMapper bindingMapper,
                                VehicleService vehicleService) {
        this.vehicleMapper = vehicleMapper;
        this.bindingMapper = bindingMapper;
        this.vehicleService = vehicleService;
    }

    public List<VehicleDto> getAll() {
        return vehicleMapper.selectList(null).stream().map(vehicleService::toDto).toList();
    }

    public VehicleDto getById(Long id) {
        return vehicleService.getVehicleById(id);
    }

    @Transactional
    public VehicleDto create(VehicleDto dto) {
        if (dto.getEcuMin() > dto.getEcuMax()) {
            throw new IllegalArgumentException("ECU最小值不能大于最大值");
        }
        Vehicle v = new Vehicle();
        v.setName(dto.getName());
        v.setGroupType(GroupType.valueOf(dto.getGroupType()));
        v.setEcuMin(dto.getEcuMin() != null ? dto.getEcuMin() : 0);
        v.setEcuMax(dto.getEcuMax() != null ? dto.getEcuMax() : 5);
        v.setIconUrl(dto.getIconUrl());
        v.setStatus(dto.getStatus() != null ? VehicleStatus.valueOf(dto.getStatus()) : VehicleStatus.ENABLED);
        vehicleMapper.insert(v);
        return vehicleService.toDto(v);
    }

    @Transactional
    public VehicleDto update(Long id, VehicleDto dto) {
        Vehicle v = vehicleMapper.selectById(id);
        if (v == null) {
            throw new RuntimeException("Vehicle not found: " + id);
        }
        if (dto.getEcuMin() > dto.getEcuMax()) {
            throw new IllegalArgumentException("ECU最小值不能大于最大值");
        }
        v.setName(dto.getName());
        v.setGroupType(GroupType.valueOf(dto.getGroupType()));
        v.setEcuMin(dto.getEcuMin());
        v.setEcuMax(dto.getEcuMax());
        v.setIconUrl(dto.getIconUrl());
        v.setStatus(VehicleStatus.valueOf(dto.getStatus()));
        vehicleMapper.updateById(v);
        return vehicleService.toDto(v);
    }

    @Transactional
    public void delete(Long id) {
        Vehicle v = vehicleMapper.selectById(id);
        if (v == null) {
            throw new RuntimeException("Vehicle not found: " + id);
        }
        bindingMapper.delete(new LambdaQueryWrapper<VehicleBigMap>().eq(VehicleBigMap::getVehicleId, id));
        vehicleMapper.deleteById(id);
    }
}
