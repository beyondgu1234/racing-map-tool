package com.racing.controller;

import com.racing.dto.SeasonDto;
import com.racing.service.AdminSeasonService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/seasons")
public class AdminSeasonController {

    private final AdminSeasonService adminSeasonService;

    public AdminSeasonController(AdminSeasonService adminSeasonService) {
        this.adminSeasonService = adminSeasonService;
    }

    @GetMapping
    public List<SeasonDto> getAll() {
        return adminSeasonService.getAll();
    }

    @GetMapping("/{id}")
    public SeasonDto getById(@PathVariable Long id) {
        return adminSeasonService.getById(id);
    }

    @PostMapping
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SeasonDto create(@RequestBody SeasonDto dto) {
        return adminSeasonService.create(dto);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public SeasonDto update(@PathVariable Long id, @RequestBody SeasonDto dto) {
        return adminSeasonService.update(id, dto);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('SUPER_ADMIN')")
    public String delete(@PathVariable Long id) {
        adminSeasonService.delete(id);
        return "ok";
    }
}