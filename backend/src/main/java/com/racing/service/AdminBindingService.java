package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.VehicleMapBindingDto;
import com.racing.entity.Vehicle;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.VehicleBigMapMapper;
import com.racing.mapper.VehicleMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AdminBindingService {

    private final VehicleBigMapMapper bindingMapper;
    private final VehicleMapper vehicleMapper;

    public AdminBindingService(VehicleBigMapMapper bindingMapper,
                                VehicleMapper vehicleMapper) {
        this.bindingMapper = bindingMapper;
        this.vehicleMapper = vehicleMapper;
    }

    public List<VehicleMapBindingDto> getBindingsBySeason(Long seasonId) {
        List<VehicleBigMap> all = bindingMapper.selectList(
                new LambdaQueryWrapper<VehicleBigMap>().eq(VehicleBigMap::getSeasonId, seasonId));
        Map<Long, List<Long>> vehicleMaps = new LinkedHashMap<>();

        for (VehicleBigMap b : all) {
            vehicleMaps.computeIfAbsent(b.getVehicleId(), k -> new ArrayList<>()).add(b.getMapId());
        }

        List<Vehicle> vehicles = vehicleMapper.selectList(null);
        Map<Long, String> vehicleNames = vehicles.stream()
                .collect(Collectors.toMap(Vehicle::getId, Vehicle::getName));

        List<VehicleMapBindingDto> result = new ArrayList<>();
        for (Vehicle v : vehicles) {
            VehicleMapBindingDto dto = new VehicleMapBindingDto();
            dto.setVehicleId(v.getId());
            dto.setVehicleName(v.getName());
            dto.setMapIds(vehicleMaps.getOrDefault(v.getId(), Collections.emptyList()));
            result.add(dto);
        }
        return result;
    }

    @Transactional
    public void saveBindings(Long seasonId, List<VehicleMapBindingDto> bindings) {
        bindingMapper.delete(
                new LambdaQueryWrapper<VehicleBigMap>().eq(VehicleBigMap::getSeasonId, seasonId));

        for (VehicleMapBindingDto dto : bindings) {
            if (dto.getMapIds() != null) {
                for (Long mapId : dto.getMapIds()) {
                    bindingMapper.insert(new VehicleBigMap(dto.getVehicleId(), seasonId, mapId));
                }
            }
        }
    }
}
