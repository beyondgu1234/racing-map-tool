package com.racing.controller;

import com.racing.dto.SeasonDto;
import com.racing.service.SeasonService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/seasons")
public class SeasonController {

    private final SeasonService seasonService;

    public SeasonController(SeasonService seasonService) {
        this.seasonService = seasonService;
    }

    @GetMapping
    public List<SeasonDto> getAllSeasons() {
        return seasonService.getAllSeasons();
    }

    @GetMapping("/current")
    public SeasonDto getCurrentSeason() {
        return seasonService.getCurrentSeason();
    }

    @GetMapping("/{id}")
    public SeasonDto getSeasonById(@PathVariable Long id) {
        return seasonService.getSeasonById(id);
    }
}