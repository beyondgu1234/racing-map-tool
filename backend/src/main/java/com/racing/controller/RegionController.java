package com.racing.controller;

import com.racing.dto.RegionDto;
import com.racing.service.RegionService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/regions")
public class RegionController {

    private final RegionService regionService;

    public RegionController(RegionService regionService) {
        this.regionService = regionService;
    }

    @GetMapping
    public List<RegionDto> getAll() {
        return regionService.getAll();
    }

    @GetMapping("/{id}")
    public RegionDto getById(@PathVariable Long id) {
        return regionService.getById(id);
    }

    @PostMapping
    public RegionDto create(@RequestBody RegionDto dto) {
        return regionService.create(dto);
    }

    @PutMapping("/{id}")
    public RegionDto update(@PathVariable Long id, @RequestBody RegionDto dto) {
        return regionService.update(id, dto);
    }

    @DeleteMapping("/{id}")
    public String delete(@PathVariable Long id) {
        regionService.delete(id);
        return "ok";
    }
}
