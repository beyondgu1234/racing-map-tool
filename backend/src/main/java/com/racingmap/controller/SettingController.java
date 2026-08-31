package com.racingmap.controller;

import com.racingmap.entity.Setting;
import com.racingmap.service.SettingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/settings")
public class SettingController {

    @Autowired
    private SettingService settingService;

    @GetMapping
    public ResponseEntity<List<Setting>> findAll() {
        return ResponseEntity.ok(settingService.findAll());
    }

    @PutMapping
    public ResponseEntity<Void> update(@RequestBody Setting setting) {
        settingService.update(setting);
        return ResponseEntity.ok().build();
    }
}
