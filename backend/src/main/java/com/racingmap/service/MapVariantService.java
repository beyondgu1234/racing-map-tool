package com.racingmap.service;

import com.racingmap.entity.GameMap;
import com.racingmap.entity.Score;
import com.racingmap.mapper.ScoreMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

/**
 * 地图天气变体分组与分数同步:
 * 同一赛道不同天气(如 曲径 / 曲径(雨)、逆转漂移 / 逆转漂移(白昼)、北环 / 北环(晴))
 * 的分数应保持一致;上传只覆盖部分变体时,自动把分数补齐到缺失的天气变体。
 * 注意:(半程) 等属于不同赛道布局,不参与天气分组。
 */
@Service
public class MapVariantService {

    /** 天气后缀(半角括号),命中即视为同一赛道不同天气 */
    private static final String[] WEATHER_SUFFIXES = {"(雨)", "(白昼)", "(晴)", "(雪)"};

    @Autowired
    private MapService mapService;

    @Autowired
    private ScoreMapper scoreMapper;

    /** 去掉天气后缀得到基础名:曲径(雨) → 曲径;曲径 → 曲径 */
    public String baseName(String name) {
        if (name == null) {
            return "";
        }
        String n = name.trim();
        for (String suffix : WEATHER_SUFFIXES) {
            if (n.endsWith(suffix)) {
                return n.substring(0, n.length() - suffix.length()).trim();
            }
        }
        return n;
    }

    /** 同一赛道不同天气的地图组(含自身):基础名相同 + 区域相同 */
    public List<GameMap> weatherGroupOf(GameMap map) {
        if (map == null || map.getName() == null || map.getRegion() == null) {
            return List.of();
        }
        String base = baseName(map.getName());
        if (base.isEmpty()) {
            return List.of();
        }
        return mapService.findAll().stream()
                .filter(m -> base.equals(baseName(m.getName()))
                        && map.getRegion().equals(m.getRegion()))
                .collect(Collectors.toList());
    }

    /**
     * 把 source 的分数同步到同组其它天气变体:
     * 缺失 → 插入;已存在但分数更低 → 更新为较高分数;已存在且不低于 → 不动。
     *
     * @return 实际新增/更新的条数
     */
    public int syncVariants(Integer carId, Integer tier, Integer sourceMapId,
                            Integer bestScore, Integer scoreTypeId, String comment) {
        if (carId == null || tier == null || sourceMapId == null || bestScore == null) {
            return 0;
        }
        GameMap source = mapService.findById(sourceMapId);
        if (source == null) {
            return 0;
        }
        List<GameMap> group = weatherGroupOf(source);
        if (group.size() < 2) {
            return 0;
        }

        int synced = 0;
        for (GameMap variant : group) {
            if (variant.getId().equals(sourceMapId)) {
                continue;
            }
            Score existing = scoreMapper.findByCarIdMapIdTier(carId, variant.getId(), tier);
            if (existing == null) {
                Score s = new Score();
                s.setCarId(carId);
                s.setMapId(variant.getId());
                s.setTier(tier);
                s.setScoreTypeId(scoreTypeId);
                s.setBestScore(bestScore);
                s.setComment(comment == null || comment.isBlank() ? "天气变体自动同步" : comment);
                scoreMapper.insert(s);
                synced++;
            } else if (existing.getBestScore() == null || bestScore > existing.getBestScore()) {
                existing.setBestScore(bestScore);
                if (scoreTypeId != null) {
                    existing.setScoreTypeId(scoreTypeId);
                }
                scoreMapper.update(existing);
                synced++;
            }
        }
        return synced;
    }
}
