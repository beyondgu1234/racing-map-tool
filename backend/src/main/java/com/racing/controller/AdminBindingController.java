package com.racing.controller;

import com.racing.dto.VehicleMapBindingDto;
import com.racing.service.AdminBindingService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/bindings")
public class AdminBindingController {

    private final AdminBindingService adminBindingService;

    public AdminBindingController(AdminBindingService adminBindingService) {
        this.adminBindingService = adminBindingService;
    }

    @GetMapping
    public List<VehicleMapBindingDto> getBindings(@RequestParam Long seasonId) {
        return adminBindingService.getBindingsBySeason(seasonId);
    }

    @PutMapping
    public String saveBindings(@RequestParam Long seasonId, @RequestBody List<VehicleMapBindingDto> bindings) {
        adminBindingService.saveBindings(seasonId, bindings);
        return "ok";
    }
}