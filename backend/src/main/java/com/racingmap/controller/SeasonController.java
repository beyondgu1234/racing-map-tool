package com.racingmap.controller;

import com.racingmap.entity.Season;
import com.racingmap.service.SeasonService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/seasons")
public class SeasonController {

    @Autowired
    private SeasonService seasonService;

    @GetMapping
    public ResponseEntity<List<Season>> findAll() {
        return ResponseEntity.ok(seasonService.findAll());
    }

    @GetMapping("/active")
    public ResponseEntity<Season> findActive() {
        Season season = seasonService.findActive();
        return season != null ? ResponseEntity.ok(season) : ResponseEntity.notFound().build();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Season> findById(@PathVariable Integer id) {
        Season season = seasonService.findById(id);
        return season != null ? ResponseEntity.ok(season) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<Void> insert(@RequestBody Season season) {
        seasonService.insert(season);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable Integer id, @RequestBody Season season) {
        season.setId(id);
        seasonService.update(season);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{id}/activate")
    public ResponseEntity<Void> activate(@PathVariable Integer id) {
        seasonService.activate(id);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        seasonService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
