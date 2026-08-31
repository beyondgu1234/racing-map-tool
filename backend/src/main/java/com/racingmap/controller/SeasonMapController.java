package com.racingmap.controller;

import com.racingmap.entity.SeasonMap;
import com.racingmap.service.SeasonMapService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/season-maps")
public class SeasonMapController {

    @Autowired
    private SeasonMapService seasonMapService;

    @GetMapping
    public ResponseEntity<List<SeasonMap>> findBySeasonId(@RequestParam Integer seasonId) {
        return ResponseEntity.ok(seasonMapService.findBySeasonId(seasonId));
    }

    @PostMapping("/batch")
    public ResponseEntity<Void> batchUpsert(@RequestBody List<SeasonMap> seasonMaps) {
        if (seasonMaps != null) {
            seasonMaps.forEach(seasonMapService::upsert);
        }
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        seasonMapService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
