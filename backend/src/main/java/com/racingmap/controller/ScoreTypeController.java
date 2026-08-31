package com.racingmap.controller;

import com.racingmap.entity.ScoreType;
import com.racingmap.service.ScoreTypeService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/score-types")
public class ScoreTypeController {

    @Autowired
    private ScoreTypeService scoreTypeService;

    @GetMapping
    public ResponseEntity<List<ScoreType>> findAll() {
        return ResponseEntity.ok(scoreTypeService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ScoreType> findById(@PathVariable Integer id) {
        ScoreType st = scoreTypeService.findById(id);
        return st != null ? ResponseEntity.ok(st) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<Void> insert(@RequestBody ScoreType scoreType) {
        scoreTypeService.insert(scoreType);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable Integer id, @RequestBody ScoreType scoreType) {
        scoreType.setId(id);
        scoreTypeService.update(scoreType);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        scoreTypeService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}