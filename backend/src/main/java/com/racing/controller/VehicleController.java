package com.racing.controller;

import com.racing.dto.MapInfoDto;
import com.racing.dto.VehicleDto;
import com.racing.service.VehicleService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/vehicles")
public class VehicleController {

    private final VehicleService vehicleService;

    public VehicleController(VehicleService vehicleService) {
        this.vehicleService = vehicleService;
    }

    @GetMapping
    public List<VehicleDto> getVehicles(
            @RequestParam(defaultValue = "EXTREME") String groupType,
            @RequestParam(defaultValue = "ENABLED") String status) {
        return vehicleService.getVehiclesByGroup(groupType, status);
    }

    @GetMapping("/all")
    public List<VehicleDto> getAllEnabled() {
        return vehicleService.getAllEnabledVehicles();
    }

    @GetMapping("/{id}")
    public VehicleDto getVehicle(@PathVariable Long id) {
        return vehicleService.getVehicleById(id);
    }

    @GetMapping("/{id}/big-maps")
    public List<MapInfoDto> getBigMaps(@PathVariable Long id, @RequestParam Long seasonId) {
        return vehicleService.getBigMapsForVehicle(id, seasonId);
    }
}