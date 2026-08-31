package com.racingmap.controller;

import com.racingmap.entity.CarGroup;
import com.racingmap.service.CarGroupService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/groups")
public class CarGroupController {

    @Autowired
    private CarGroupService carGroupService;

    @GetMapping
    public ResponseEntity<List<CarGroup>> findAll() {
        return ResponseEntity.ok(carGroupService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<CarGroup> findById(@PathVariable Integer id) {
        CarGroup group = carGroupService.findById(id);
        return group != null ? ResponseEntity.ok(group) : ResponseEntity.notFound().build();
    }

    @PostMapping
    public ResponseEntity<Void> insert(@RequestBody CarGroup group) {
        carGroupService.insert(group);
        return ResponseEntity.ok().build();
    }

    @PutMapping("/{id}")
    public ResponseEntity<Void> update(@PathVariable Integer id, @RequestBody CarGroup group) {
        group.setId(id);
        carGroupService.update(group);
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        carGroupService.deleteById(id);
        return ResponseEntity.ok().build();
    }
}