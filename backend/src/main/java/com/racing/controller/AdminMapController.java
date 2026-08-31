package com.racing.controller;

import com.racing.dto.MapInfoDto;
import com.racing.service.AdminMapService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/maps")
public class AdminMapController {

    private final AdminMapService adminMapService;

    public AdminMapController(AdminMapService adminMapService) {
        this.adminMapService = adminMapService;
    }

    @GetMapping
    public List<MapInfoDto> getAll(@RequestParam(required = false) Long seasonId) {
        if (seasonId != null) {
            return adminMapService.getBySeasonId(seasonId);
        }
        return adminMapService.getAll();
    }

    @GetMapping("/{id}")
    public MapInfoDto getById(@PathVariable Long id) {
        return adminMapService.getById(id);
    }

    @PostMapping
    public MapInfoDto create(@RequestBody MapInfoDto dto) {
        return adminMapService.create(dto);
    }

    @PutMapping("/{id}")
    public MapInfoDto update(@PathVariable Long id, @RequestBody MapInfoDto dto) {
        return adminMapService.update(id, dto);
    }

    @DeleteMapping("/{id}")
    public String delete(@PathVariable Long id) {
        adminMapService.delete(id);
        return "ok";
    }
}