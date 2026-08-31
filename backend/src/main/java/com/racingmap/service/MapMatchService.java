package com.racingmap.service;

import com.racingmap.dto.OcrRow;
import com.racingmap.entity.GameMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

/**
 * 把 OCR 识别出的地图名(可能截断、含错字)与数据库地图做模糊匹配。
 * 策略:精确 > 包含(截断常见) > Jaro-Winkler 相似度。
 */
@Service
public class MapMatchService {

    /** 自动匹配的最低置信度 */
    private static final double AUTO_MATCH_THRESHOLD = 0.90;
    /** 自动匹配要求与第二名候选的差距(短图名/变体图名较多,阈值不宜过严) */
    private static final double GAP_THRESHOLD = 0.05;

    @Autowired
    private MapService mapService;

    /** 对一行识别结果执行匹配,填充 mapId / candidates / confidence / matched */
    public void match(OcrRow row) {
        String query = normalize(row.getMapText());
        // 使用缓存的完整地图列表(Redis 优先),OCR 多行匹配不再反复查库
        List<ScoredMap> scored = mapService.findAll().stream()
                .map(m -> new ScoredMap(m, similarity(m, query)))
                .filter(s -> s.similarity > 0)
                .sorted(Comparator.comparingDouble((ScoredMap s) -> s.similarity).reversed())
                .collect(Collectors.toList());

        List<OcrRow.MapCandidate> candidates = scored.stream().limit(3).map(s -> {
            OcrRow.MapCandidate c = new OcrRow.MapCandidate();
            c.setId(s.map.getId());
            c.setName(s.map.getName());
            c.setRegion(s.map.getRegion());
            c.setScore(Math.round(s.similarity * 100.0) / 100.0);
            return c;
        }).collect(Collectors.toList());
        row.setCandidates(candidates);

        if (query.isEmpty()) {
            row.setMatched(false);
            return;
        }
        if (!scored.isEmpty()) {
            ScoredMap top = scored.get(0);
            boolean clearGap = scored.size() == 1
                    || top.similarity - scored.get(1).similarity >= GAP_THRESHOLD;
            // 精确命中(1.0)直接自动匹配;模糊命中(含截断/错字)要求置信度够高且与第二名差距明显
            if (top.similarity >= 1.0
                    || (top.similarity >= AUTO_MATCH_THRESHOLD && clearGap)) {
                row.setMatched(true);
                row.setMapId(top.map.getId());
                row.setMapName(top.map.getName());
                row.setMapRegion(top.map.getRegion());
                row.setConfidence(Math.round(top.similarity * 100.0) / 100.0);
                return;
            }
            // 未达到自动匹配:不预选地图,避免识别幻觉文本自动带错误地图入库;
            // candidates 仍返回给前端参考,地图必须由人工确认
        }
        row.setMatched(false);
    }

    private double similarity(GameMap map, String query) {
        String name = normalize(map.getName());
        String region = normalize(map.getRegion());
        if (name.isEmpty() || query.isEmpty()) {
            return 0;
        }
        // 截图常见格式为「区域·地图名」(如 贵州·云上贵州),与 区域+名称 / 名称+区域 组合比较取最高分
        double best = similarityRaw(name, query);
        if (!region.isEmpty()) {
            best = Math.max(best, similarityRaw(region + name, query));
            best = Math.max(best, similarityRaw(name + region, query));
        }
        return best;
    }

    private double similarityRaw(String name, String query) {
        if (name.isEmpty() || query.isEmpty()) {
            return 0;
        }
        if (name.equals(query)) {
            return 1.0;
        }
        // 包含关系:识别名可能是完整名的前缀/子串(截断),或识别名比库名更长(多余字符)
        if (name.contains(query) || query.contains(name)) {
            int min = Math.min(name.length(), query.length());
            int max = Math.max(name.length(), query.length());
            return 0.80 + 0.20 * ((double) min / max);
        }
        // 模糊相似度(识别错字/漏字)
        double jw = jaroWinkler(name, query);
        return jw >= 0.55 ? jw : 0;
    }

    /** 归一化:去空白、全角转半角、去掉常见分隔符,便于比对 */
    public static String normalize(String s) {
        if (s == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        for (char ch : s.toCharArray()) {
            if (ch >= 0xFF01 && ch <= 0xFF5E) {
                ch = (char) (ch - 0xFEE0); // 全角 → 半角
            }
            if (ch == '　') {
                ch = ' ';
            }
            if (Character.isWhitespace(ch)) {
                continue;
            }
            if ("()（）·・•、,，.。:：/\\|-_—+*#".indexOf(ch) >= 0) {
                continue;
            }
            sb.append(Character.toLowerCase(ch));
        }
        return sb.toString();
    }

    /** Jaro-Winkler 相似度 */
    private static double jaroWinkler(String a, String b) {
        if (a.equals(b)) {
            return 1.0;
        }
        int lenA = a.length();
        int lenB = b.length();
        if (lenA == 0 || lenB == 0) {
            return 0;
        }
        int matchDistance = Math.max(lenA, lenB) / 2 - 1;
        boolean[] matchA = new boolean[lenA];
        boolean[] matchB = new boolean[lenB];
        int matches = 0;
        for (int i = 0; i < lenA; i++) {
            int start = Math.max(0, i - matchDistance);
            int end = Math.min(i + matchDistance + 1, lenB);
            for (int j = start; j < end; j++) {
                if (matchB[j] || a.charAt(i) != b.charAt(j)) {
                    continue;
                }
                matchA[i] = true;
                matchB[j] = true;
                matches++;
                break;
            }
        }
        if (matches == 0) {
            return 0;
        }
        int transpositions = 0;
        int k = 0;
        for (int i = 0; i < lenA; i++) {
            if (!matchA[i]) {
                continue;
            }
            while (!matchB[k]) {
                k++;
            }
            if (a.charAt(i) != b.charAt(k)) {
                transpositions++;
            }
            k++;
        }
        double jaro = ((double) matches / lenA + (double) matches / lenB
                + (double) (matches - transpositions / 2) / matches) / 3.0;
        int prefix = 0;
        int maxPrefix = Math.min(4, Math.min(lenA, lenB));
        while (prefix < maxPrefix && a.charAt(prefix) == b.charAt(prefix)) {
            prefix++;
        }
        return jaro + prefix * 0.1 * (1 - jaro);
    }

    private static class ScoredMap {
        final GameMap map;
        final double similarity;

        ScoredMap(GameMap map, double similarity) {
            this.map = map;
            this.similarity = similarity;
        }
    }
}
