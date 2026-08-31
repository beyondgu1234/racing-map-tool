package com.racingmap.controller;

import com.racingmap.service.VisitorStatService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 访客统计:POST /visit 由前台每次进入页面调用(公开),
 * GET / 读取今日实时统计与最近历史(前台页脚与后台首页共用)。
 */
@RestController
@RequestMapping("/api/stats")
public class StatsController {

    @Autowired
    private VisitorStatService visitorStatService;

    @PostMapping("/visit")
    public ResponseEntity<Map<String, Object>> visit(@RequestBody(required = false) Map<String, String> body) {
        String visitorId = body == null ? null : body.get("visitorId");
        return ResponseEntity.ok(visitorStatService.recordVisit(visitorId));
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> stats() {
        return ResponseEntity.ok(visitorStatService.getStats());
    }
}
