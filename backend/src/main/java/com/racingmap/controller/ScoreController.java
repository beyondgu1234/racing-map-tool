package com.racingmap.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.racingmap.entity.Score;
import com.racingmap.dto.CarTierPair;
import com.racingmap.dto.BatchScoreTypeRequest;
import com.racingmap.dto.TeamQueryResult;
import com.racingmap.service.ScoreService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Collections;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/scores")
public class ScoreController {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private ScoreService scoreService;

    @GetMapping
    public ResponseEntity<List<Score>> findAll() {
        return ResponseEntity.ok(scoreService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Score> findById(@PathVariable Integer id) {
        Score score = scoreService.findById(id);
        return score != null ? ResponseEntity.ok(score) : ResponseEntity.notFound().build();
    }

    /**
     * 按车辆+阶数查询 - 查看该车该阶的大分图合集(无数据自动回退满阶)
     */
    @GetMapping("/car/{carId}")
    public ResponseEntity<List<Score>> findByCarId(
            @PathVariable Integer carId,
            @RequestParam(required = false, defaultValue = "0") Integer tier) {
        return ResponseEntity.ok(scoreService.findByCarIdAndTier(carId, tier));
    }

    /**
     * 按地图查询 - 查看该地图的推荐车辆
     */
    @GetMapping("/map/{mapId}")
    public ResponseEntity<List<Score>> findByMapId(@PathVariable Integer mapId) {
        return ResponseEntity.ok(scoreService.findByMapId(mapId));
    }

    /**
     * 组队查询 - 选 1-4 辆(车+阶数),找共同大分图 + 建议禁用
     */
    @PostMapping("/team")
    public ResponseEntity<?> teamQuery(@RequestBody List<CarTierPair> pairs) {
        try {
            TeamQueryResult result = scoreService.teamQuery(pairs);
            return ResponseEntity.ok(result);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Collections.singletonMap("message", e.getMessage()));
        }
    }

    @PostMapping
    public ResponseEntity<?> insert(@RequestBody Score score) {
        try {
            scoreService.insert(score);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Collections.singletonMap("message", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Integer id, @RequestBody Score score) {
        try {
            score.setId(id);
            scoreService.update(score);
            return ResponseEntity.ok().build();
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Collections.singletonMap("message", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteById(@PathVariable Integer id) {
        scoreService.deleteById(id);
        return ResponseEntity.ok().build();
    }

    /**
     * 批量删除评分
     */
    @PostMapping("/batch-delete")
    public ResponseEntity<Void> batchDelete(@RequestBody List<Integer> ids) {
        scoreService.deleteByIds(ids);
        return ResponseEntity.ok().build();
    }

    /**
     * 批量修改评分类型
     */
    @PostMapping("/batch-type")
    public ResponseEntity<?> batchUpdateScoreType(@RequestBody BatchScoreTypeRequest request) {
        try {
            int updated = scoreService.batchUpdateScoreType(request.getIds(), request.getScoreTypeId());
            return ResponseEntity.ok(java.util.Map.of("updated", updated));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    /**
     * 一键修正赛季图评分类型:新图统一为赛季图,非新图清除赛季图(改为一般)
     */
    @PostMapping("/reconcile-season-type")
    public ResponseEntity<Map<String, Object>> reconcileSeasonScoreTypes() {
        return ResponseEntity.ok(scoreService.reconcileSeasonScoreTypes());
    }

    /**
     * 一键补齐天气变体:同赛道不同天气(雨/白昼/晴等)的分数保持一致,
     * 遍历现有评分补上缺失的天气变体(已有更高分的保持不变)。
     */
    @PostMapping("/backfill-weather")
    public ResponseEntity<Map<String, Object>> backfillWeatherVariants() {
        return ResponseEntity.ok(scoreService.backfillWeatherVariants());
    }

    /**
     * 一键按分档规则重算评分类型:赛季新图→赛季图,其余按「最高分-5 内大分图、
     * 再下 5 内优势图、再下 5 内一般、其余劣势图」重算。
     */
    @PostMapping("/reclassify-types")
    public ResponseEntity<?> reclassifyScoreTypes() {
        try {
            return ResponseEntity.ok(scoreService.reclassifyScoreTypes());
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", e.getMessage()));
        }
    }

    /**
     * 排位禁图界面截图识别:解析截图中的地图,结合队员评分判断需要 ban 的地图
     */
    @PostMapping("/ban/ocr")
    public ResponseEntity<?> analyzeBanOcr(
            @RequestParam("files") List<MultipartFile> files,
            @RequestParam(value = "members", required = false) String membersJson) {
        try {
            List<CarTierPair> members = membersJson == null || membersJson.isBlank()
                    ? Collections.emptyList()
                    : objectMapper.readValue(membersJson,
                            objectMapper.getTypeFactory().constructCollectionType(List.class, CarTierPair.class));
            return ResponseEntity.ok(scoreService.analyzeBanOcr(files, members));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Collections.singletonMap("message", e.getMessage()));
        } catch (IOException e) {
            return ResponseEntity.badRequest().body(Collections.singletonMap("message", "图片解析失败: " + e.getMessage()));
        }
    }
}
