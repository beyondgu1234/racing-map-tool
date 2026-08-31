package com.racingmap.controller;

import com.racingmap.entity.ContentItem;
import com.racingmap.service.ContentItemService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 公告/更新记录:GET 公开(前台展示仅启用内容),写操作由 AuthInterceptor 保护
 */
@RestController
@RequestMapping("/api/contents")
public class ContentController {

    @Autowired
    private ContentItemService contentItemService;

    @GetMapping
    public ResponseEntity<?> list(@RequestParam(required = false) String type) {
        try {
            if (type == null || type.isBlank()) {
                // 后台管理:全部内容
                return ResponseEntity.ok(contentItemService.findAll());
            }
            // 前台展示:仅启用中的内容
            return ResponseEntity.ok(contentItemService.findEnabledByType(type));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> insert(@RequestBody ContentItem item) {
        try {
            contentItemService.insert(item);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Integer id, @RequestBody ContentItem item) {
        try {
            item.setId(id);
            contentItemService.update(item);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteById(@PathVariable Integer id) {
        try {
            contentItemService.deleteById(id);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("message", e.getMessage()));
        }
    }
}
