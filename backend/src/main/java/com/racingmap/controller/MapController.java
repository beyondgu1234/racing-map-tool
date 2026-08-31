package com.racingmap.controller;

import com.racingmap.entity.GameMap;
import com.racingmap.service.MapService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/maps")
public class MapController {

    @Autowired
    private MapService mapService;

    @GetMapping
    public ResponseEntity<List<GameMap>> findAll() {
        return ResponseEntity.ok(mapService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<GameMap> findById(@PathVariable Integer id) {
        GameMap gameMap = mapService.findById(id);
        return gameMap != null ? ResponseEntity.ok(gameMap) : ResponseEntity.notFound().build();
    }

    @GetMapping("/search")
    public ResponseEntity<List<GameMap>> searchByName(@RequestParam String keyword) {
        return ResponseEntity.ok(mapService.searchByName(keyword));
    }

    @PostMapping
    public ResponseEntity<?> insert(@RequestBody GameMap gameMap) {
        if (gameMap.getName() == null || gameMap.getName().isBlank()) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", "地图名称不能为空"));
        }
        String region = gameMap.getRegion() == null ? "" : gameMap.getRegion().trim();
        if (mapService.findByNameAndRegion(gameMap.getName().trim(), region) != null) {
            return ResponseEntity.badRequest().body(java.util.Map.of(
                    "message", "该区域下已存在同名地图:" + gameMap.getName().trim()));
        }
        gameMap.setName(gameMap.getName().trim());
        gameMap.setRegion(region);
        mapService.insert(gameMap);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Integer id, @RequestBody GameMap gameMap) {
        gameMap.setId(id);
        gameMap.setName(gameMap.getName().trim());
        gameMap.setRegion(gameMap.getRegion() == null ? "" : gameMap.getRegion().trim());
        GameMap existing = mapService.findByNameAndRegion(gameMap.getName(), gameMap.getRegion());
        if (existing != null && !existing.getId().equals(id)) {
            return ResponseEntity.badRequest().body(java.util.Map.of(
                    "message", "该区域下已存在同名地图:" + gameMap.getName()));
        }
        mapService.update(gameMap);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        mapService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}
