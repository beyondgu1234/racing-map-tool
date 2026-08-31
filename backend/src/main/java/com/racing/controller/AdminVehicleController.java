package com.racing.controller;

import com.racing.dto.VehicleDto;
import com.racing.service.AdminVehicleService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/vehicles")
public class AdminVehicleController {

    private final AdminVehicleService adminVehicleService;

    public AdminVehicleController(AdminVehicleService adminVehicleService) {
        this.adminVehicleService = adminVehicleService;
    }

    @GetMapping
    public List<VehicleDto> getAll() {
        return adminVehicleService.getAll();
    }

    @GetMapping("/{id}")
    public VehicleDto getById(@PathVariable Long id) {
        return adminVehicleService.getById(id);
    }

    @PostMapping
    public VehicleDto create(@RequestBody VehicleDto dto) {
        return adminVehicleService.create(dto);
    }

    @PutMapping("/{id}")
    public VehicleDto update(@PathVariable Long id, @RequestBody VehicleDto dto) {
        return adminVehicleService.update(id, dto);
    }

    @DeleteMapping("/{id}")
    public String delete(@PathVariable Long id) {
        adminVehicleService.delete(id);
        return "ok";
    }
}