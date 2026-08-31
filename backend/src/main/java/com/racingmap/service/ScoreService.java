package com.racingmap.service;

import com.racingmap.dto.BanSuggestion;
import com.racingmap.dto.BanOcrResponse;
import com.racingmap.dto.CarTierPair;
import com.racingmap.dto.MemberSummary;
import com.racingmap.dto.OcrRow;
import com.racingmap.dto.TeamQueryResult;
import com.racingmap.entity.Car;
import com.racingmap.entity.Score;
import com.racingmap.entity.ScoreType;
import com.racingmap.entity.Setting;
import com.racingmap.mapper.CarMapper;
import com.racingmap.mapper.ScoreMapper;
import com.racingmap.mapper.ScoreTypeMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class ScoreService {

    @Autowired
    private ScoreMapper scoreMapper;

    @Autowired
    private CarMapper carMapper;

    @Autowired
    private ScoreTypeMapper scoreTypeMapper;

    @Autowired
    private OcrService ocrService;

    @Autowired
    private SeasonMapService seasonMapService;

    @Autowired
    private SettingService settingService;

    @Autowired
    private MapVariantService mapVariantService;

    @Cacheable(value = "scores", key = "'all'")
    public List<Score> findAll() {
        return scoreMapper.findAll();
    }

    @Cacheable(value = "scores", key = "#id")
    public Score findById(Integer id) {
        return scoreMapper.findById(id);
    }

    /**
     * 按车辆+阶数查询。该阶无数据的地图,自动回退展示满阶数据(fromFullTier=true)。
     */
    @Cacheable(value = "scores", key = "#carId + ':' + (#tier == null ? 0 : #tier)")
    public List<Score> findByCarIdAndTier(Integer carId, Integer tier) {
        int t = tier == null ? 0 : tier;
        List<Score> rows = scoreMapper.findByCarIdAndTier(carId, t);
        rows.forEach(r -> r.setQueryTier(t));

        int fullTier = getFullTier();
        if (t != fullTier) {
            Set<Integer> mapIds = rows.stream().map(Score::getMapId).collect(Collectors.toSet());
            List<Score> fullRows = scoreMapper.findByCarIdAndTier(carId, fullTier);
            for (Score fr : fullRows) {
                if (!mapIds.contains(fr.getMapId())) {
                    fr.setFromFullTier(true);
                    fr.setQueryTier(t);
                    rows.add(fr);
                    mapIds.add(fr.getMapId());
                }
            }
        }
        sortRows(rows);
        return rows;
    }

    @Cacheable(value = "scores", key = "'map:' + #mapId")
    public List<Score> findByMapId(Integer mapId) {
        return scoreMapper.findByMapId(mapId);
    }

    /**
     * 组队查询:1-4 辆车(含阶数),每辆车按阶回退满阶后参与统计。
     * 返回 共同大分图交集 + 建议禁用列表 + 各成员个人大分图合集
     */
    public TeamQueryResult teamQuery(List<CarTierPair> pairs) {
        List<CarTierPair> valid = pairs == null ? List.of()
                : pairs.stream().filter(p -> p.getCarId() != null).collect(Collectors.toList());
        if (valid.isEmpty()) {
            throw new IllegalArgumentException("请至少选择 1 辆车");
        }
        if (valid.size() > 4) {
            throw new IllegalArgumentException("组队人数最多 4 人");
        }

        List<Score> all = new ArrayList<>();
        for (CarTierPair p : valid) {
            all.addAll(findByCarIdAndTier(p.getCarId(), p.getTier()));
        }

        Map<String, Integer> indexByKey = new HashMap<>();
        for (int i = 0; i < valid.size(); i++) {
            indexByKey.put(key(valid.get(i)), i);
        }

        Map<Integer, List<Score>> byMap = all.stream()
                .collect(Collectors.groupingBy(Score::getMapId));

        List<Score> intersection = new ArrayList<>();
        List<Score> banRows = new ArrayList<>();

        for (List<Score> rows : byMap.values()) {
            Map<Integer, Score> byMember = new HashMap<>();
            for (Score s : rows) {
                Integer idx = indexByKey.get(key(s.getCarId(), s.getQueryTier()));
                if (idx != null) {
                    byMember.putIfAbsent(idx, s);
                }
            }
            if (byMember.size() != valid.size()) {
                continue; // 并非所有成员都有该图数据,不计入交集/禁用
            }
            // 共同大分图交集:赛季图/大分图/优势图/一般(评分值 >= 3)都算
            boolean allIncluded = byMember.values().stream()
                    .allMatch(s -> s.getScoreValue() != null && s.getScoreValue() >= 3);
            boolean noneIncluded = byMember.values().stream()
                    .noneMatch(s -> s.getScoreValue() != null && s.getScoreValue() >= 3);
            if (allIncluded) {
                intersection.addAll(byMember.values());
            } else if (noneIncluded) {
                banRows.addAll(byMember.values());
            }
        }

        intersection.sort(Comparator.comparing(Score::getMapName));
        List<BanSuggestion> banSuggestions = buildBanSuggestions(banRows);
        List<MemberSummary> members = buildMemberSummaries(valid, all);

        TeamQueryResult result = new TeamQueryResult();
        result.setIntersection(intersection);
        result.setBanSuggestions(banSuggestions);
        result.setMembers(members);
        return result;
    }

    private List<BanSuggestion> buildBanSuggestions(List<Score> banRows) {
        Map<Integer, List<Score>> byMap = banRows.stream()
                .collect(Collectors.groupingBy(Score::getMapId));
        List<BanSuggestion> suggestions = new ArrayList<>();
        for (List<Score> rows : byMap.values()) {
            BanSuggestion s = new BanSuggestion();
            s.setMapId(rows.get(0).getMapId());
            s.setMapName(rows.get(0).getMapName());
            double avg = rows.stream().mapToInt(Score::getScoreValue).average().orElse(0);
            s.setAvgScoreValue(Math.round(avg * 100.0) / 100.0);
            rows.sort(Comparator.comparing(Score::getCarName));
            s.setEntries(rows);
            suggestions.add(s);
        }
        suggestions.sort(Comparator.comparing(BanSuggestion::getAvgScoreValue));
        return suggestions;
    }

    private List<MemberSummary> buildMemberSummaries(List<CarTierPair> valid, List<Score> all) {
        List<MemberSummary> members = new ArrayList<>();
        for (int i = 0; i < valid.size(); i++) {
            CarTierPair p = valid.get(i);
            int queryTier = p.getTier() == null ? 0 : p.getTier();
            List<Score> highScores = all.stream()
                    .filter(s -> s.getCarId().equals(p.getCarId()) && Objects.equals(s.getQueryTier(), queryTier))
                    .filter(Score::getIsHighScore)
                    .sorted(Comparator.comparing(Score::getScoreValue).reversed())
                    .collect(Collectors.toList());
            Car car = carMapper.findById(p.getCarId());
            MemberSummary m = new MemberSummary();
            m.setIndex(i);
            m.setCarId(p.getCarId());
            m.setTier(queryTier);
            m.setCarName(car != null ? car.getName() : "车辆#" + p.getCarId());
            m.setGroupName(car != null ? car.getGroupName() : "");
            m.setHighScoreMapCount(highScores.size());
            m.setHighScores(highScores);
            members.add(m);
        }
        return members;
    }

    private int getFullTier() {
        Setting setting = settingService.findByKey("full_tier");
        if (setting == null || setting.getSettingValue() == null || setting.getSettingValue().isBlank()) {
            return 5;
        }
        try {
            return Integer.parseInt(setting.getSettingValue());
        } catch (NumberFormatException e) {
            return 5;
        }
    }

    private void sortRows(List<Score> rows) {
        rows.sort(Comparator
                .comparing(Score::getScoreValue, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(Score::getBestScore, Comparator.nullsLast(Comparator.reverseOrder()))
                .thenComparing(s -> Boolean.TRUE.equals(s.getFromFullTier()))
                .thenComparing(Score::getMapName));
    }

    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public int insert(Score score) {
        enforceSeasonScoreType(score);
        int n = scoreMapper.insert(score);
        // 同赛道不同天气的分数保持一致:补齐/拉齐缺失的天气变体
        mapVariantService.syncVariants(score.getCarId(), score.getTier(), score.getMapId(),
                score.getBestScore(), score.getScoreTypeId(), score.getComment());
        return n;
    }

    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public int update(Score score) {
        enforceSeasonScoreType(score);
        int n = scoreMapper.update(score);
        mapVariantService.syncVariants(score.getCarId(), score.getTier(), score.getMapId(),
                score.getBestScore(), score.getScoreTypeId(), score.getComment());
        return n;
    }

    /**
     * 一键补齐历史数据:遍历现有评分,把缺失的天气变体分数同步上
     * (如只有 曲径 的分数,自动补 曲径(雨);已有且分数更高的保持不变)。
     */
    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"},
            allEntries = true)
    public Map<String, Object> backfillWeatherVariants() {
        List<Score> all = scoreMapper.findAll();
        Set<String> visited = new HashSet<>();
        int synced = 0;
        int affectedRows = 0;
        for (Score s : all) {
            if (s.getCarId() == null || s.getTier() == null || s.getMapId() == null || s.getBestScore() == null) {
                continue;
            }
            String key = s.getCarId() + ":" + s.getTier() + ":" + s.getMapId();
            if (!visited.add(key)) {
                continue;
            }
            int n = mapVariantService.syncVariants(s.getCarId(), s.getTier(), s.getMapId(),
                    s.getBestScore(), s.getScoreTypeId(), s.getComment());
            synced += n;
            if (n > 0) {
                affectedRows++;
            }
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("synced", synced);
        result.put("affectedScoreRows", affectedRows);
        return result;
    }

    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public int deleteById(Integer id) {
        return scoreMapper.deleteById(id);
    }

    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public int deleteByIds(List<Integer> ids) {
        if (ids == null || ids.isEmpty()) {
            return 0;
        }
        return scoreMapper.deleteByIds(ids);
    }

    /** 批量修改评分类型 */
    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public int batchUpdateScoreType(List<Integer> ids, Integer scoreTypeId) {
        if (ids == null || ids.isEmpty()) {
            throw new IllegalArgumentException("请先选择要修改的评分");
        }
        if (scoreTypeId == null || scoreTypeMapper.findById(scoreTypeId) == null) {
            throw new IllegalArgumentException("评分类型不存在");
        }
        // 「赛季图」仅允许用在赛季新图上
        ScoreType seasonType = scoreTypeMapper.findByName("赛季图");
        if (seasonType != null && seasonType.getId().equals(scoreTypeId)) {
            Set<Integer> newMapIds = seasonNewMapIds();
            boolean hasNonNew = scoreMapper.findAll().stream()
                    .filter(s -> ids.contains(s.getId()))
                    .anyMatch(s -> s.getMapId() == null || !newMapIds.contains(s.getMapId()));
            if (hasNonNew) {
                throw new IllegalArgumentException("「赛季图」评分类型仅用于赛季新图,所选评分中包含非新图地图");
            }
        }
        return scoreMapper.updateScoreTypeByIds(ids, scoreTypeId);
    }

    /**
     * 修正赛季图评分类型:
     * ① 赛季新图上的分数类型统一改为「赛季图」;
     * ② 非赛季新图但类型为「赛季图」的分数改为「一般」。
     */
    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"}, allEntries = true)
    public Map<String, Object> reconcileSeasonScoreTypes() {
        Set<Integer> newMapIds = seasonNewMapIds();
        ScoreType seasonType = scoreTypeMapper.findByName("赛季图");
        ScoreType defaultType = scoreTypeMapper.findByName("一般");
        int setSeason = 0;
        int clearSeason = 0;
        if (seasonType != null && !newMapIds.isEmpty()) {
            setSeason = scoreMapper.updateScoreTypeByMapIds(new ArrayList<>(newMapIds), seasonType.getId());
        }
        if (seasonType != null && defaultType != null && !newMapIds.isEmpty()) {
            clearSeason = scoreMapper.updateScoreTypeByMapIdsNotIn(
                    new ArrayList<>(newMapIds), seasonType.getId(), defaultType.getId());
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("setSeasonType", setSeason);
        result.put("clearedFromNonNewMaps", clearSeason);
        result.put("totalSeasonNewMaps", newMapIds.size());
        return result;
    }

    /** 保存分数时的赛季图判断:新图必须为赛季图;赛季图不能用于非新图 */
    private void enforceSeasonScoreType(Score score) {
        if (score == null || score.getMapId() == null) {
            return;
        }
        ScoreType seasonType = scoreTypeMapper.findByName("赛季图");
        if (seasonType == null) {
            return;
        }
        if (seasonNewMapIds().contains(score.getMapId())) {
            score.setScoreTypeId(seasonType.getId());
        } else if (seasonType.getId().equals(score.getScoreTypeId())) {
            throw new IllegalArgumentException("「赛季图」评分类型仅用于赛季新图,该地图不是赛季新图,请选择其他评分类型");
        }
    }

    private Set<Integer> seasonNewMapIds() {
        List<Integer> ids = seasonMapService.findNewMapIdsByActiveSeason();
        return new HashSet<>(ids == null ? List.of() : ids);
    }

    /**
     * 解析「排位禁图界面」截图:识别截图中的地图,按各队员的评分类型判断是否需要 ban。
     * 规则:该图对全体队员都是「劣势图」,或全员均无该图分数数据时,建议禁用并高亮。
     */
    public BanOcrResponse analyzeBanOcr(List<MultipartFile> files, List<CarTierPair> members) throws IOException {
        Setting ocrEnabled = settingService.findByKey("ban_ocr_enabled");
        if (ocrEnabled != null && "0".equals(ocrEnabled.getSettingValue())) {
            throw new IllegalArgumentException("排位禁图识别已由管理员关闭");
        }
        List<CarTierPair> valid = members == null ? List.of()
                : members.stream().filter(m -> m.getCarId() != null).collect(Collectors.toList());
        if (valid.isEmpty()) {
            throw new IllegalArgumentException("请至少选择 1 辆车");
        }
        if (valid.size() > 4) {
            throw new IllegalArgumentException("组队人数最多 4 人");
        }
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("请上传排位禁图界面截图");
        }
        // 只识别最新的一张截图(ban 倒计时场景,旧截图不再处理)
        if (files.size() > 1) {
            files = files.subList(files.size() - 1, files.size());
        }

        List<OcrRow> rows = ocrService.parseBanMaps(files);
        BanOcrResponse response = new BanOcrResponse();
        for (OcrRow row : rows) {
            BanOcrResponse.BanMap banMap = new BanOcrResponse.BanMap();
            banMap.setRawText(row.getRawLine());
            if (row.isEmptySlot()) {
                // 空位格子:不参与地图统计,仅占位
                banMap.setEmptySlot(true);
                response.getMaps().add(banMap);
                continue;
            }
            banMap.setMapId(row.getMapId());
            // 未自动匹配的行 mapName 可能为空,回退到识别文本,前端仍能展示
            banMap.setMapName(row.getMapName() != null ? row.getMapName() : row.getMapText());
            banMap.setMapRegion(row.getMapRegion());
            banMap.setConfidence(row.getConfidence());
            banMap.setUncertain(!row.isMatched());

            boolean allLow = true;
            boolean allNoData = true;
            for (int i = 0; i < valid.size(); i++) {
                CarTierPair p = valid.get(i);
                BanOcrResponse.Member member = new BanOcrResponse.Member();
                member.setIndex(i);
                Car car = carMapper.findById(p.getCarId());
                member.setCarName(car != null ? car.getName() : "车辆#" + p.getCarId());
                int t = p.getTier() == null ? 0 : p.getTier();
                member.setTier(t);
                Score score = findByCarIdAndTier(p.getCarId(), t).stream()
                        .filter(s -> s.getMapId() != null && s.getMapId().equals(row.getMapId()))
                        .findFirst().orElse(null);
                if (score == null) {
                    member.setNoData(true);
                    allLow = false;
                } else {
                    allNoData = false;
                    member.setScoreTypeName(score.getScoreTypeName());
                    member.setScoreValue(score.getScoreValue());
                    member.setBestScore(score.getBestScore());
                    member.setFromFullTier(Boolean.TRUE.equals(score.getFromFullTier()));
                    // 劣势图(2) 及以下才算低分
                    if (score.getScoreValue() == null || score.getScoreValue() > 2) {
                        allLow = false;
                    }
                }
                banMap.getMembers().add(member);
            }
            // 全员均无该图分数数据(且地图已自动匹配) → 建议禁用;
            // 未自动匹配(待确认)的地图不自动判禁,避免把没认出来的图当禁用目标
            if (allNoData && row.getMapId() != null) {
                banMap.setBan(true);
                // 不返回原因文案:红色高亮 + 建议禁用标签已足够醒目
            } else if (allLow) {
                banMap.setBan(true);
            }
            response.getMaps().add(banMap);
        }
        response.setTotal(rows.size());
        response.setBannedCount((int) response.getMaps().stream()
                .filter(BanOcrResponse.BanMap::isBan).count());
        return response;
    }

    /**
     * 按新分档规则重算所有非赛季图评分类型(2026-08-19):
     * 每辆车每个阶数内,除赛季新图(赛季图)外:
     * 最高分-5 分及以内 → 大分图;再往下 5 分及以内 → 优势图;
     * 再往下 5 分及以内 → 一般;其余 → 劣势图。
     */
    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"},
            allEntries = true)
    public Map<String, Object> reclassifyScoreTypes() {
        ScoreType seasonType = scoreTypeMapper.findByName("赛季图");
        ScoreType highType = scoreTypeMapper.findByName("大分图");
        ScoreType advantageType = scoreTypeMapper.findByName("优势图");
        ScoreType normalType = scoreTypeMapper.findByName("一般");
        ScoreType lowType = scoreTypeMapper.findByName("劣势图");
        if (highType == null || advantageType == null || normalType == null || lowType == null) {
            throw new IllegalArgumentException("缺少评分类型:大分图/优势图/一般/劣势图");
        }

        List<Score> all = scoreMapper.findAll();
        Map<String, List<Score>> byCarTier = all.stream()
                .filter(s -> s.getCarId() != null && s.getTier() != null)
                .collect(Collectors.groupingBy(s -> s.getCarId() + ":" + s.getTier()));
        Set<Integer> newMapIds = seasonNewMapIds();
        int changed = 0;

        for (List<Score> rows : byCarTier.values()) {
            int maxScore = rows.stream()
                    .filter(s -> s.getBestScore() != null && !newMapIds.contains(s.getMapId()))
                    .mapToInt(Score::getBestScore)
                    .max()
                    .orElse(-1);
            if (maxScore < 0) {
                continue;
            }
            for (Score s : rows) {
                Integer targetId;
                if (seasonType != null && newMapIds.contains(s.getMapId())) {
                    targetId = seasonType.getId();
                } else if (s.getBestScore() == null) {
                    continue;
                } else if (s.getBestScore() >= maxScore - 5) {
                    targetId = highType.getId();
                } else if (s.getBestScore() >= maxScore - 10) {
                    targetId = advantageType.getId();
                } else if (s.getBestScore() >= maxScore - 15) {
                    targetId = normalType.getId();
                } else {
                    targetId = lowType.getId();
                }
                if (!targetId.equals(s.getScoreTypeId())) {
                    s.setScoreTypeId(targetId);
                    scoreMapper.update(s);
                    changed++;
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reclassified", changed);
        result.put("totalScores", all.size());
        return result;
    }

    private String key(CarTierPair p) {
        return key(p.getCarId(), p.getTier() == null ? 0 : p.getTier());
    }

    private String key(Integer carId, Integer tier) {
        return carId + ":" + (tier == null ? 0 : tier);
    }
}
