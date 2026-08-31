package com.racingmap.service;

import com.racingmap.dto.ImportResult;
import com.racingmap.entity.Car;
import com.racingmap.entity.CarGroup;
import com.racingmap.entity.GameMap;
import com.racingmap.entity.Score;
import com.racingmap.entity.ScoreType;
import com.racingmap.entity.Season;
import com.racingmap.entity.SeasonMap;
import com.racingmap.mapper.CarGroupMapper;
import com.racingmap.mapper.CarMapper;
import com.racingmap.mapper.MapMapper;
import com.racingmap.mapper.ScoreMapper;
import com.racingmap.mapper.ScoreTypeMapper;
import com.racingmap.mapper.SeasonMapper;
import com.racingmap.mapper.SeasonMapMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class ImportService {

    @Autowired
    private CarMapper carMapper;
    @Autowired
    private CarGroupMapper carGroupMapper;
    @Autowired
    private MapMapper mapMapper;
    @Autowired
    private ScoreTypeMapper scoreTypeMapper;
    @Autowired
    private ScoreMapper scoreMapper;
    @Autowired
    private SeasonMapper seasonMapper;
    @Autowired
    private SeasonMapMapper seasonMapMapper;

    @Autowired
    private CacheManager cacheManager;

    @Autowired
    private MapVariantService mapVariantService;

    public ImportResult importData(String type, List<Map<String, Object>> rows) {
        ImportResult result = new ImportResult();
        if (rows == null) {
            return result;
        }
        int processed = 0;
        for (Map<String, Object> row : rows) {
            processed++;
            try {
                switch (type) {
                    case "cars" -> importCar(row);
                    case "maps" -> importMap(row);
                    case "scores" -> importScore(row);
                    case "season-maps" -> importSeasonMap(row);
                    default -> throw new IllegalArgumentException("不支持的导入类型: " + type);
                }
                result.setSuccessCount(result.getSuccessCount() + 1);
            } catch (Exception e) {
                result.getErrors().add("第" + processed + "行: " + e.getMessage());
            }
        }
        // 导入直接走 mapper 写库,绕过了 Service 的 @CacheEvict,这里统一清空业务缓存
        clearAllCaches();
        return result;
    }

    /** Redis 缓存整体失效(数据量小,全清代价可忽略);Redis 不可用时静默降级 */
    private void clearAllCaches() {
        try {
            for (String name : cacheManager.getCacheNames()) {
                Cache cache = cacheManager.getCache(name);
                if (cache != null) {
                    cache.clear();
                }
            }
        } catch (Exception e) {
            System.out.println("[Import] 清空缓存失败(忽略): " + e.getMessage());
        }
    }

    private void importCar(Map<String, Object> row) {
        String name = str(row.get("name"));
        if (name.isEmpty()) {
            throw new IllegalArgumentException("车辆名称(name)不能为空");
        }
        String groupName = str(row.get("groupName"));
        if (groupName.isEmpty()) {
            groupName = "运动组";
        }
        CarGroup group = carGroupMapper.findByName(groupName);
        if (group == null) {
            group = new CarGroup();
            group.setName(groupName);
            group.setSortOrder(99);
            carGroupMapper.insert(group);
        }
        Car car = carMapper.findByName(name);
        if (car == null) {
            car = new Car();
            car.setName(name);
            car.setGroupId(group.getId());
            car.setBrand(str(row.get("brand")));
            car.setStrength(intVal(row.get("strength"), 0));
            car.setPopularity(intVal(row.get("popularity"), 0));
            carMapper.insert(car);
        } else {
            car.setGroupId(group.getId());
            if (!str(row.get("brand")).isEmpty()) {
                car.setBrand(str(row.get("brand")));
            }
            car.setStrength(intVal(row.get("strength"), car.getStrength() == null ? 0 : car.getStrength()));
            car.setPopularity(intVal(row.get("popularity"), car.getPopularity() == null ? 0 : car.getPopularity()));
            carMapper.update(car);
        }
    }

    private void importMap(Map<String, Object> row) {
        String name = str(row.get("name"));
        if (name.isEmpty()) {
            throw new IllegalArgumentException("地图名称(name)不能为空");
        }
        String region = str(row.get("region"));
        // 地图唯一键为(名称, 区域),按两者匹配
        GameMap map = mapMapper.findByNameAndRegion(name, region);
        if (map == null) {
            map = new GameMap();
            map.setName(name);
            map.setRegion(region);
            map.setDescription(str(row.get("description")));
            mapMapper.insert(map);
        } else {
            if (!str(row.get("description")).isEmpty()) {
                map.setDescription(str(row.get("description")));
            }
            mapMapper.update(map);
        }
    }

    private void importScore(Map<String, Object> row) {
        String carName = str(row.get("carName"));
        String mapName = str(row.get("mapName"));
        if (carName.isEmpty()) {
            throw new IllegalArgumentException("车辆名称(carName)不能为空");
        }
        if (mapName.isEmpty()) {
            throw new IllegalArgumentException("地图名称(mapName)不能为空");
        }
        Car car = carMapper.findByName(carName);
        if (car == null) {
            throw new IllegalArgumentException("车辆不存在,请先导入车辆: " + carName);
        }
        String mapRegion = str(row.get("mapRegion"));
        // 同名地图可能出现在不同区域,评分导入时可用 mapRegion 精确指定
        GameMap map = mapRegion.isEmpty()
                ? mapMapper.findByName(mapName)
                : mapMapper.findByNameAndRegion(mapName, mapRegion);
        if (map == null) {
            throw new IllegalArgumentException("地图不存在,请先导入地图: "
                    + mapName + (mapRegion.isEmpty() ? "" : "(" + mapRegion + ")"));
        }
        String typeName = str(row.get("scoreTypeName"));
        if (typeName.isEmpty()) {
            typeName = "一般";
        }
        ScoreType type = scoreTypeMapper.findByName(typeName);
        if (type == null) {
            throw new IllegalArgumentException("评分类型不存在: " + typeName);
        }
        int tier = intVal(row.get("tier"), 5); // 阶数不填默认满阶 5
        if (tier < 0 || tier > 5) {
            throw new IllegalArgumentException("阶数(tier)必须在 0-5 之间: " + tier);
        }
        Score score = new Score();
        score.setCarId(car.getId());
        score.setMapId(map.getId());
        score.setTier(tier);
        score.setScoreTypeId(type.getId());
        score.setBestLapTime(parseLapTime(str(row.get("bestLapTime"))));
        score.setBestScore(intVal(row.get("bestScore"), null));
        score.setComment(str(row.get("comment")));

        // 车辆 + 阶数 + 地图(名称+区域已决定 map_id)一致 → 更新;否则插入
        Score existing = scoreMapper.findByCarIdMapIdTier(car.getId(), map.getId(), tier);
        if (existing == null) {
            scoreMapper.insert(score);
            mapVariantService.syncVariants(car.getId(), tier, map.getId(),
                    score.getBestScore(), type.getId(), score.getComment());
            return;
        }
        // 更新:空值保留原值
        if (score.getBestScore() == null) {
            score.setBestScore(existing.getBestScore());
        }
        if (score.getComment() == null || score.getComment().isBlank()) {
            score.setComment(existing.getComment());
        }
        if (score.getBestLapTime() == null) {
            score.setBestLapTime(existing.getBestLapTime());
        } else if (score.getBestScore() != null && score.getBestScore().equals(existing.getBestScore())
                && existing.getBestLapTime() != null
                && score.getBestLapTime() > existing.getBestLapTime()) {
            // 相同分数下导入的圈速更慢 → 更新成(较)慢的圈速
        }
        score.setId(existing.getId());
        scoreMapper.update(score);
        mapVariantService.syncVariants(car.getId(), tier, map.getId(),
                score.getBestScore(), score.getScoreTypeId(), score.getComment());
    }

    private void importSeasonMap(Map<String, Object> row) {
        String mapName = str(row.get("mapName"));
        if (mapName.isEmpty()) {
            throw new IllegalArgumentException("地图名称(mapName)不能为空");
        }
        GameMap map = mapMapper.findByName(mapName);
        if (map == null) {
            throw new IllegalArgumentException("地图不存在,请先导入地图: " + mapName);
        }
        String seasonName = str(row.get("seasonName"));
        Season season;
        if (seasonName.isEmpty()) {
            season = seasonMapper.findActive();
            if (season == null) {
                throw new IllegalArgumentException("没有当前赛季,请指定 seasonName 或先在后台创建赛季");
            }
        } else {
            season = seasonMapper.findByName(seasonName);
            if (season == null) {
                throw new IllegalArgumentException("赛季不存在: " + seasonName);
            }
        }
        SeasonMap sm = new SeasonMap();
        sm.setSeasonId(season.getId());
        sm.setMapId(map.getId());
        sm.setIsNewMap(boolVal(row.get("isNewMap"), false));
        sm.setNewMapBonus(intVal(row.get("newMapBonus"), 0));
        seasonMapMapper.upsert(sm);
    }

    private static String str(Object o) {
        return o == null ? "" : String.valueOf(o).trim();
    }

    private static Integer intVal(Object o, Integer def) {
        if (o == null) {
            return def;
        }
        if (o instanceof Number n) {
            return n.intValue();
        }
        try {
            return Integer.parseInt(str(o));
        } catch (NumberFormatException e) {
            return def;
        }
    }

    private static Double doubleVal(Object o) {
        if (o == null) {
            return null;
        }
        if (o instanceof Number n) {
            return n.doubleValue();
        }
        try {
            return Double.parseDouble(str(o));
        } catch (NumberFormatException e) {
            return null;
        }
    }

    /**
     * 解析圈速,支持 分:秒.毫秒(如 1:23.456)、分:秒:毫秒(如 1:23:456)、纯秒(如 83.456)
     */
    private static Double parseLapTime(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        s = s.trim();
        try {
            if (s.contains(":")) {
                String[] parts = s.split(":");
                if (parts.length == 2) {
                    return Double.parseDouble(parts[0].trim()) * 60 + Double.parseDouble(parts[1].trim());
                }
                if (parts.length == 3) {
                    return Double.parseDouble(parts[0].trim()) * 60
                            + Double.parseDouble(parts[1].trim())
                            + Double.parseDouble(parts[2].trim()) / 1000.0;
                }
            }
            return Double.parseDouble(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private static Boolean boolVal(Object o, Boolean def) {
        if (o == null) {
            return def;
        }
        if (o instanceof Boolean b) {
            return b;
        }
        if (o instanceof Number n) {
            return n.intValue() != 0;
        }
        String s = str(o).toLowerCase();
        if (s.equals("1") || s.equals("true") || s.equals("yes") || s.equals("是")) {
            return true;
        }
        if (s.equals("0") || s.equals("false") || s.equals("no") || s.equals("否")) {
            return false;
        }
        return def;
    }
}
