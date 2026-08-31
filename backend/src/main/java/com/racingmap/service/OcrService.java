package com.racingmap.service;

import com.racingmap.dto.OcrImportItem;
import com.racingmap.dto.OcrImportRequest;
import com.racingmap.dto.OcrParseResponse;
import com.racingmap.dto.OcrRow;
import com.racingmap.entity.Car;
import com.racingmap.entity.GameMap;
import com.racingmap.entity.Score;
import com.racingmap.entity.ScoreType;
import com.racingmap.entity.Setting;
import com.racingmap.mapper.ScoreMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import net.sourceforge.tess4j.ITessAPI;
import net.sourceforge.tess4j.ITesseract;
import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.Word;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.io.ByteArrayInputStream;
import java.awt.image.BufferedImage;
import java.awt.Rectangle;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 图片识别:上传车辆不同地图的分数截图 → OCR 解析「地图名 + 分数」 →
 * 模糊匹配地图 → 重复地图取最高分 → 导入分数管理 / 导出 Excel。
 */
@Service
public class OcrService {

    /** OCR 训练数据目录(chi_sim.traineddata / eng.traineddata) */
    @Value("${ocr.tessdata-dir:./tessdata}")
    private String tessdataDir;
    /** OCR 引擎: paddle(优先,PaddleOCR 本地服务) / tesseract */
    @Value("${ocr.engine:paddle}")
    private String ocrEngine;
    /** PaddleOCR 本地服务地址 */
    @Value("${ocr.paddle-url:http://127.0.0.1:5001/ocr}")
    private String paddleUrl;
    /** PaddleOCR 调用超时(毫秒) */
    @Value("${ocr.paddle-timeout-ms:30000}")
    private long paddleTimeoutMs;
    /** 过滤低置信度识别行(0-1,PaddleOCR 置信度低于该值的行不参与配对) */
    @Value("${ocr.min-confidence:0.1}")
    private double minConfidence;
    /** 相同图片识别结果是否缓存到 Redis(重复识别秒回) */
    @Value("${ocr.cache-enabled:true}")
    private boolean ocrCacheEnabled;
    /** OCR 结果缓存 TTL(秒) */
    @Value("${ocr.cache-ttl-seconds:86400}")
    private long ocrCacheTtlSeconds;

    @Autowired
    private ScoreMapper scoreMapper;
    @Autowired
    private MapMatchService mapMatchService;
    @Autowired
    private CarService carService;
    @Autowired
    private MapService mapService;
    @Autowired
    private ScoreTypeService scoreTypeService;
    @Autowired
    private SeasonMapService seasonMapService;
    @Autowired
    private MapVariantService mapVariantService;
    @Autowired
    private SettingService settingService;
    /** Redis 客户端(未配置/不可用时自动降级为不缓存) */
    @Autowired(required = false)
    private StringRedisTemplate stringRedisTemplate;

    private static final Pattern NUMBER_PATTERN = Pattern.compile("\\d+");
    private static final Pattern CHINESE_PATTERN = Pattern.compile("[\\u4e00-\\u9fff]");
    private final ObjectMapper objectMapper = new ObjectMapper();
    /** 复用的 HTTP 客户端(连接池 + keep-alive,避免每次请求重建连接) */
    private static final HttpClient PADDLE_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    /** OCR 结果缓存键前缀 */
    private static final String OCR_CACHE_PREFIX = "racingmap:ocr:";

    /** 解析一组图片,返回每行的地图名+分数及地图匹配结果 */
    public OcrParseResponse parseImages(List<MultipartFile> files, Integer carId, Integer tier) throws IOException {
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("请至少上传一张图片");
        }
        int t = tier == null ? 5 : tier;
        if (t < 0 || t > 5) {
            throw new IllegalArgumentException("阶数必须在 0-5 之间");
        }
        Car car = carService.findById(carId);
        if (car == null) {
            throw new IllegalArgumentException("车辆不存在: " + carId);
        }
        int maxScore = resolveMaxScore();

        List<OcrRow> rows = new ArrayList<>();
        for (MultipartFile file : files) {
            String fileName = file.getOriginalFilename();
            for (RawPair pair : ocrFile(file.getBytes(), fileName, maxScore)) {
                OcrRow row = buildRow(pair, fileName, maxScore);
                if (row != null) {
                    mapMatchService.match(row);
                    rows.add(row);
                }
            }
        }

        dedup(rows);

        OcrParseResponse response = new OcrParseResponse();
        response.setCarId(carId);
        response.setCarName(car.getName());
        response.setTier(t);
        response.setRows(rows);
        response.setTotal(rows.size());
        response.setMatchedCount((int) rows.stream().filter(r -> !r.isDuplicate() && r.isMatched()).count());
        response.setReviewCount((int) rows.stream().filter(r -> !r.isDuplicate() && !r.isMatched()).count());
        response.setDuplicateCount((int) rows.stream().filter(OcrRow::isDuplicate).count());
        response.setMaxScore(maxScore);
        return response;
    }

    /** 识别单张图片,返回「地图名 + 分数」候选对 */
    private List<RawPair> ocrFile(byte[] bytes, String fileName, int maxScore) {
        return pairLines(ocrRawLines(bytes, fileName, false), maxScore);
    }

    /** 识别单张图片,返回按 y 阅读顺序的原始行(OcrLine 带置信度);相同图片优先读 Redis 缓存 */
    private List<OcrLine> ocrRawLines(byte[] bytes, String fileName, boolean fast) {
        String cacheKey = null;
        if (ocrCacheEnabled && stringRedisTemplate != null) {
            cacheKey = OCR_CACHE_PREFIX + (fast ? "fast:" : "acc:") + sha256Hex(bytes);
            List<OcrLine> cached = readOcrCache(cacheKey);
            if (cached != null) {
                System.out.println("[OCR] 命中 Redis 缓存: " + fileName + " (" + cached.size() + " 行)");
                return cached;
            }
        }
        try {
            List<OcrLine> lines;
            if ("paddle".equalsIgnoreCase(ocrEngine)) {
                try {
                    lines = ocrViaPaddle(bytes, fast);
                } catch (Exception e) {
                    // PaddleOCR 服务不可用:明确报错,不静默回退 Tesseract(对游戏截图识别质量差,会误导用户)
                    System.out.println("[OCR] PaddleOCR 调用失败: " + e.getMessage());
                    throw new IllegalStateException(
                            "OCR 识别服务未就绪,请稍候重试(确认 5001 端口 OCR 服务已启动,日志见 logs/ocr.out.log)");
                }
            } else {
                lines = ocrViaTesseractLines(bytes);
            }
            // 阅读顺序:先按 y 分行,同一行内按 x 从左到右,保证多图截图按图片顺序展示
            lines.sort(Comparator.comparingDouble((OcrLine l) -> l.y)
                    .thenComparingDouble(l -> l.x));
            if (cacheKey != null) {
                writeOcrCache(cacheKey, lines);
            }
            return lines;
        } catch (Exception e) {
            throw new IllegalArgumentException("图片识别失败(" + fileName + "): " + e.getMessage());
        }
    }

    /** 读取 OCR 结果缓存,缓存不可用时返回 null(不影响正常识别) */
    private List<OcrLine> readOcrCache(String key) {
        try {
            String json = stringRedisTemplate.opsForValue().get(key);
            if (json == null || json.isEmpty()) {
                return null;
            }
            JsonNode arr = objectMapper.readTree(json);
            if (!arr.isArray()) {
                return null;
            }
            List<OcrLine> lines = new ArrayList<>();
            for (JsonNode node : arr) {
                lines.add(new OcrLine(
                        node.path("text").asText(),
                        node.path("conf").asDouble(1.0),
                        node.path("x").asDouble(0.0),
                        node.path("y").asDouble(0.0)));
            }
            return lines.isEmpty() ? null : lines;
        } catch (Exception e) {
            System.out.println("[OCR] 读取 Redis 缓存失败(忽略,继续识别): " + e.getMessage());
            return null;
        }
    }

    /** 写入 OCR 结果缓存,Redis 不可用时静默降级 */
    private void writeOcrCache(String key, List<OcrLine> lines) {
        try {
            ArrayNode arr = objectMapper.createArrayNode();
            for (OcrLine line : lines) {
                ObjectNode node = arr.addObject();
                node.put("text", line.text);
                node.put("conf", line.conf);
                node.put("x", line.x);
                node.put("y", line.y);
            }
            stringRedisTemplate.opsForValue()
                    .set(key, arr.toString(), Duration.ofSeconds(ocrCacheTtlSeconds));
        } catch (Exception e) {
            System.out.println("[OCR] 写入 Redis 缓存失败(忽略): " + e.getMessage());
        }
    }

    /** 图片字节 SHA-256,用作缓存键 */
    private static String sha256Hex(byte[] data) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(data);
            StringBuilder sb = new StringBuilder();
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Tesseract 路径:放大 → 词级识别 → 按 y 聚类成行 */
    private List<OcrLine> ocrViaTesseractLines(byte[] bytes) throws IOException {
        File dataDir = new File(tessdataDir);
        if (!dataDir.isDirectory()
                || !new File(dataDir, "chi_sim.traineddata").exists()
                || !new File(dataDir, "eng.traineddata").exists()) {
            throw new IllegalArgumentException("缺少 OCR 训练数据,请将 chi_sim.traineddata 和 eng.traineddata "
                    + "放到 " + dataDir.getAbsolutePath() + " 目录(见 README)");
        }
        ITesseract tesseract = new Tesseract();
        tesseract.setDatapath(dataDir.getAbsolutePath());
        tesseract.setLanguage("chi_sim+eng");

        BufferedImage image = ImageIO.read(new ByteArrayInputStream(bytes));
        if (image == null) {
            throw new IllegalArgumentException("无法读取图片(格式不支持)");
        }
        image = upscaleIfNeeded(image);
        List<Word> words = tesseract.getWords(image, ITessAPI.TessPageIteratorLevel.RIL_WORD);
        List<String> lineTexts = clusterWordsToLines(words);
        List<OcrLine> lines = new ArrayList<>(lineTexts.size());
        for (String t : lineTexts) {
            lines.add(new OcrLine(t, 1.0, 0.0, 0.0));
        }
        return lines;
    }

    /**
     * 解析「排位禁图界面」截图:识别出其中的地图名并匹配数据库。
     * 能自动匹配(≥0.90)的行直接保留;未自动匹配但存在较像候选(截断/错字/小字)
     * 的行也保留并交由前端标记「待确认」,避免多图截图只识别出一张。
     */
    public List<OcrRow> parseBanMaps(List<MultipartFile> files) throws IOException {
        List<OcrRow> rows = new ArrayList<>();
        Set<String> seenKeys = new HashSet<>();
        for (MultipartFile file : files) {
            String fileName = file.getOriginalFilename();
            for (OcrLine line : ocrRawLines(file.getBytes(), fileName, true)) {
                if (line.conf < minConfidence) {
                    continue;
                }
                String text = toHalfWidth(line.text).replaceAll("\\s+", "");
                if (text.isEmpty() || text.chars().filter(c -> c >= 0x4e00 && c <= 0x9fff).count() < 2) {
                    continue;
                }
                // 禁图界面的「放弃禁用」格子:保留为空位,展示时占位但不作为地图
                if (text.contains("放弃禁用") || text.contains("取消禁用")) {
                    OcrRow empty = new OcrRow();
                    empty.setFileName(fileName);
                    empty.setRawLine(text);
                    empty.setMapText("放弃禁用");
                    empty.setEmptySlot(true);
                    if (seenKeys.add("empty")) {
                        rows.add(empty);
                    }
                    continue;
                }
                OcrRow row = new OcrRow();
                row.setFileName(fileName);
                row.setRawLine(text);
                row.setMapText(cleanName(text));
                mapMatchService.match(row);
                // 未自动匹配时,要求存在相似度足够的候选(过滤标题/按钮等无关文字)
                if (!row.isMatched()) {
                    double top = row.getCandidates().isEmpty()
                            ? 0.0 : row.getCandidates().get(0).getScore();
                    if (top < 0.75) {
                        continue;
                    }
                    // 禁图界面地图名为「区域·地图名」格式(带 · / ・ 分隔符);
                    // 识别文本不含分隔符时需更高相似度才保留,过滤组别/玩家名/标题等 UI 文字
                    // (如「极限组」「千年牛」「赛季主题」)
                    if (!row.getMapText().contains("·") && !row.getMapText().contains("・") && top < 0.85) {
                        continue;
                    }
                }
                // 同一地图只保留一行(未匹配行按识别文本去重,避免同一地图重复出现)
                String dedupKey = row.getMapId() != null
                        ? "id:" + row.getMapId() : "txt:" + row.getMapText();
                if (!seenKeys.add(dedupKey)) {
                    continue;
                }
                rows.add(row);
            }
        }
        // 「放弃禁用」空位固定排在第一排第一格,其余按图片阅读顺序排列
        rows.sort(Comparator.comparing(OcrRow::isEmptySlot).reversed());
        return rows;
    }

    /** PaddleOCR 本地服务:原始图片字节 → 按 y 排序的行(文本 + 置信度) */
    private List<OcrLine> ocrViaPaddle(byte[] bytes, boolean fast) throws Exception {
        String url = paddleUrl;
        if (fast) {
            url += url.contains("?") ? "&mode=fast" : "?mode=fast";
        }
        HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                .timeout(Duration.ofMillis(paddleTimeoutMs))
                .header("Content-Type", "application/octet-stream")
                .POST(HttpRequest.BodyPublishers.ofByteArray(bytes))
                .build();
        HttpResponse<byte[]> response = PADDLE_CLIENT.send(request, HttpResponse.BodyHandlers.ofByteArray());
        if (response.statusCode() != 200) {
            throw new IOException("OCR 服务返回 " + response.statusCode());
        }
        JsonNode root = objectMapper.readTree(response.body());
        List<OcrLine> lines = new ArrayList<>();
        for (JsonNode node : root.path("lines")) {
            lines.add(new OcrLine(
                    node.path("text").asText(),
                    node.path("conf").asDouble(1.0),
                    node.path("x").asDouble(0.0),
                    node.path("y").asDouble(0.0)));
        }
        return lines;
    }

    /**
     * 把 OCR 行(按 y 阅读顺序)配成「地图名 + 分数」。
     * 兼容:① 同一行同时有中文和数字;② 名字行与分数行相邻(名字先行或分数先行);
     * ③ 名字与分数中间夹杂其它文字行(用待配对队列兜底,避免漏配)。
     */
    private List<RawPair> pairLines(List<OcrLine> lines, int maxScore) {
        List<RawPair> pairs = new ArrayList<>();
        List<String> pendingNames = new ArrayList<>();
        List<String> pendingScores = new ArrayList<>();
        for (OcrLine line : lines) {
            if (line == null || line.text == null) {
                continue;
            }
            if (line.conf < minConfidence) {
                continue; // 低置信度行多为噪点/乱码,直接过滤
            }
            String text = toHalfWidth(line.text).replaceAll("\\s+", "");
            if (text.isEmpty()) {
                continue;
            }
            boolean hasCn = CHINESE_PATTERN.matcher(text).find();
            boolean hasNum = NUMBER_PATTERN.matcher(text).find();
            if (hasCn && hasNum) {
                OcrRow row = parseLine(text, null, maxScore);
                if (row != null) {
                    pairs.add(new RawPair(row.getMapText(), row.getScore()));
                }
                pendingNames.clear();
                pendingScores.clear();
            } else if (hasCn) {
                String clean = cleanName(text);
                if (clean.chars().filter(c -> c >= 0x4e00 && c <= 0x9fff).count() >= 2) {
                    if (!pendingScores.isEmpty()) {
                        // 分数先行布局:直接用此前挂起的分数配对
                        pairs.add(new RawPair(clean, parseScore(pendingScores.remove(0))));
                    } else {
                        pendingNames.add(clean);
                    }
                }
            } else if (hasNum) {
                Integer score = parseScore(text);
                if (score == null) {
                    continue;
                }
                if (!pendingNames.isEmpty()) {
                    // 名字先行布局:与最近一个未配对的名称配对
                    pairs.add(new RawPair(pendingNames.remove(pendingNames.size() - 1), score));
                } else {
                    pendingScores.add(text);
                }
            }
        }
        // 行尾兜底:剩余名字与分数按顺序配对(容忍中间夹杂其它行导致的不相邻)
        int n = Math.min(pendingNames.size(), pendingScores.size());
        for (int i = 0; i < n; i++) {
            pairs.add(new RawPair(pendingNames.get(i), parseScore(pendingScores.get(i))));
        }
        return pairs;
    }

    /** 由「地图名 + 分数」构造识别行 */
    private OcrRow buildRow(RawPair pair, String fileName, int maxScore) {
        if (pair == null || pair.name == null || pair.score == null) {
            return null;
        }
        String clean = cleanName(pair.name);
        if (clean.chars().filter(c -> c >= 0x4e00 && c <= 0x9fff).count() < 2) {
            return null;
        }
        OcrRow row = new OcrRow();
        row.setFileName(fileName);
        row.setRawLine((pair.name + " " + pair.score).trim());
        row.setMapText(clean);
        row.setScore(pair.score);
        row.setScoreNeedsReview(pair.score < 100 || pair.score > maxScore);
        return row;
    }

    private static String cleanName(String name) {
        if (name == null) {
            return "";
        }
        // 保留数字(地图名可能含数字,如「1号公路」),仅去掉首尾独立数字(名次/分数/计时)
        return name.replaceAll("\\s+", "")
                .replaceAll("[^\\u4e00-\\u9fffA-Za-z0-9·・•()（）\\-—]", "")
                .replaceFirst("^[0-9]+", "")
                .replaceFirst("[0-9]+$", "");
    }

    private static Integer parseScore(String text) {
        if (text == null) {
            return null;
        }
        Matcher m = NUMBER_PATTERN.matcher(text);
        int lastStart = -1;
        String last = null;
        while (m.find()) {
            lastStart = m.start();
            last = m.group();
        }
        return last == null ? null : Integer.parseInt(last);
    }

    /** 中间结构:识别出的地图名 + 分数 */
    private static class RawPair {
        final String name;
        final Integer score;

        RawPair(String name, Integer score) {
            this.name = name;
            this.score = score;
        }
    }

    /** OCR 识别行:文本 + 置信度(0-1) + y 坐标(阅读顺序) */
    private static class OcrLine {
        final String text;
        final double conf;
        final double x;
        final double y;

        OcrLine(String text, double conf, double x, double y) {
            this.text = text;
            this.conf = conf;
            this.x = x;
            this.y = y;
        }
    }

    /** 从 OCR 行文本中提取「分数 + 地图名」,无法解析时返回 null */
    private OcrRow parseLine(String raw, String fileName, int maxScore) {
        if (raw == null) {
            return null;
        }
        String text = toHalfWidth(raw).replaceAll("\\s+", "");
        if (text.isEmpty() || !CHINESE_PATTERN.matcher(text).find()) {
            return null; // 不含中文的行(时间/标题等)不是分数行
        }
        List<Integer> numbers = new ArrayList<>();
        Matcher m = NUMBER_PATTERN.matcher(text);
        while (m.find()) {
            numbers.add(Integer.parseInt(m.group()));
        }
        if (numbers.isEmpty()) {
            return null;
        }

        Integer score;
        String name;
        if (text.matches(".*\\d+$")) {
            // 常见布局:地图名 + 分数(分数在行尾)
            Matcher m2 = NUMBER_PATTERN.matcher(text);
            int lastStart = 0;
            String last = "";
            while (m2.find()) {
                lastStart = m2.start();
                last = m2.group();
            }
            score = Integer.parseInt(last);
            name = text.substring(0, lastStart);
        } else {
            // 布局:分数 + 地图名,或分数在中间 → 取行内最大数字作为分数
            int max = numbers.stream().mapToInt(Integer::intValue).max().orElse(-1);
            if (max < 0) {
                return null;
            }
            score = max;
            String maxStr = String.valueOf(max);
            int idx = text.lastIndexOf(maxStr);
            if (idx >= 0) {
                name = text.substring(0, idx) + text.substring(idx + maxStr.length());
            } else {
                name = text.replaceAll("\\d+", "");
            }
        }

        // 去掉名次等残留数字,保留中文/字母/数字/常见符号(地图名可能含数字)
        String clean = name.replaceAll("\\s+", "")
                .replaceAll("[^\\u4e00-\\u9fffA-Za-z0-9·・•()（）\\-—]", "")
                .replaceFirst("^[0-9]+", "")
                .replaceFirst("[0-9]+$", "");
        long chineseCount = clean.chars().filter(c -> c >= 0x4e00 && c <= 0x9fff).count();
        if (chineseCount < 2 || score == null) {
            return null;
        }

        OcrRow row = new OcrRow();
        row.setFileName(fileName);
        row.setRawLine(raw);
        row.setMapText(clean);
        row.setScore(score);
        row.setScoreNeedsReview(score < 100 || score > maxScore);
        return row;
    }

    /** 同一地图(自动匹配成功的)只保留最高分,其余标记 duplicate */
    private void dedup(List<OcrRow> rows) {
        Map<Integer, OcrRow> bestByMap = new LinkedHashMap<>();
        for (OcrRow r : rows) {
            if (!r.isMatched() || r.getMapId() == null) {
                continue;
            }
            OcrRow best = bestByMap.get(r.getMapId());
            if (best == null
                    || (r.getScore() != null && (best.getScore() == null || r.getScore() > best.getScore()))) {
                bestByMap.put(r.getMapId(), r);
            }
        }
        for (OcrRow r : rows) {
            if (r.isMatched() && r.getMapId() != null && bestByMap.get(r.getMapId()) != r) {
                r.setDuplicate(true);
                r.setKeepScore(bestByMap.get(r.getMapId()).getScore());
            }
        }
    }

    /** 导入分数管理:同一车辆+地图+阶数已存在时,分数更高才更新(重复地图自动保留最高分) */
    @CacheEvict(value = {"scores", "cars", "maps", "groups", "scoreTypes", "seasons", "seasonMaps", "settings"},
            allEntries = true)
    public Map<String, Object> importRows(OcrImportRequest request) {
        Map<Integer, OcrImportItem> best = dedupItems(request);
        int tier = request.getTier() == null ? 5 : request.getTier();
        ScoreType defaultType = scoreTypeService.findByName("一般");
        if (defaultType == null) {
            throw new IllegalArgumentException("缺少默认评分类型:一般");
        }
        // 赛季新图 → 赛季图;其他地图按分数从高到低分配类型(最高分大分图,每减一分降一级)
        Map<Integer, Integer> typeByMapId = assignScoreTypes(new ArrayList<>(best.values()));

        int inserted = 0;
        int updated = 0;
        int skipped = 0;
        int synced = 0;
        for (OcrImportItem item : best.values()) {
            Score existing = scoreMapper.findByCarIdMapIdTier(request.getCarId(), item.getMapId(), tier);
            if (existing == null) {
                Score score = new Score();
                score.setCarId(request.getCarId());
                score.setMapId(item.getMapId());
                score.setTier(tier);
                score.setScoreTypeId(typeByMapId.getOrDefault(item.getMapId(), defaultType.getId()));
                score.setBestScore(item.getScore());
                score.setComment(blankToDefault(item.getComment(), "图片识别导入"));
                scoreMapper.insert(score);
                synced += mapVariantService.syncVariants(request.getCarId(), tier, item.getMapId(),
                        item.getScore(), score.getScoreTypeId(), score.getComment());
                inserted++;
            } else if (existing.getBestScore() == null || item.getScore() > existing.getBestScore()) {
                existing.setBestScore(item.getScore());
                existing.setScoreTypeId(typeByMapId.getOrDefault(item.getMapId(), defaultType.getId()));
                if (item.getComment() != null && !item.getComment().isBlank()) {
                    existing.setComment(item.getComment());
                }
                scoreMapper.update(existing);
                synced += mapVariantService.syncVariants(request.getCarId(), tier, item.getMapId(),
                        item.getScore(), existing.getScoreTypeId(), existing.getComment());
                updated++;
            } else {
                skipped++;
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("total", best.size());
        result.put("inserted", inserted);
        result.put("updated", updated);
        result.put("skipped", skipped);
        result.put("synced", synced);
        return result;
    }

    /** 导出 Excel(列与「数据导入」的分数模板一致,可直接再导入) */
    public byte[] exportExcel(OcrImportRequest request) throws IOException {
        Car car = carService.findById(request.getCarId());
        if (car == null) {
            throw new IllegalArgumentException("车辆不存在: " + request.getCarId());
        }
        Map<Integer, OcrImportItem> best = dedupItems(request);
        int tier = request.getTier() == null ? 5 : request.getTier();
        Map<Integer, Integer> typeByMapId = assignScoreTypes(new ArrayList<>(best.values()));
        Map<Integer, String> typeNameById = new LinkedHashMap<>();
        for (Integer typeId : typeByMapId.values()) {
            if (!typeNameById.containsKey(typeId)) {
                ScoreType st = scoreTypeService.findById(typeId);
                typeNameById.put(typeId, st != null ? st.getName() : "一般");
            }
        }

        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("评分");
            String[] headers = {"车辆名称", "地图名称", "地图区域", "阶数", "评分类型",
                    "最佳圈速(分:秒.毫秒)", "最高分", "备注"};
            CellStyle headerStyle = wb.createCellStyle();
            Font font = wb.createFont();
            font.setBold(true);
            headerStyle.setFont(font);
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
                sheet.setColumnWidth(i, 18 * 256);
            }

            int r = 1;
            for (OcrImportItem item : best.values()) {
                GameMap map = mapService.findById(item.getMapId());
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(car.getName());
                row.createCell(1).setCellValue(map != null ? map.getName() : "");
                row.createCell(2).setCellValue(map != null && map.getRegion() != null ? map.getRegion() : "");
                row.createCell(3).setCellValue(tier);
                row.createCell(4).setCellValue(
                        typeNameById.getOrDefault(typeByMapId.get(item.getMapId()), "一般"));
                row.createCell(5).setCellValue("");
                row.createCell(6).setCellValue(item.getScore() == null ? 0 : item.getScore());
                row.createCell(7).setCellValue(blankToDefault(item.getComment(), "图片识别导入"));
            }

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            wb.write(out);
            return out.toByteArray();
        }
    }

    /** 校验请求并去重:同一地图只保留最高分(保持顺序) */
    private Map<Integer, OcrImportItem> dedupItems(OcrImportRequest request) {
        if (request == null || request.getCarId() == null) {
            throw new IllegalArgumentException("请先选择车辆");
        }
        Car car = carService.findById(request.getCarId());
        if (car == null) {
            throw new IllegalArgumentException("车辆不存在: " + request.getCarId());
        }
        int tier = request.getTier() == null ? 5 : request.getTier();
        if (tier < 0 || tier > 5) {
            throw new IllegalArgumentException("阶数必须在 0-5 之间");
        }
        Map<Integer, OcrImportItem> best = new LinkedHashMap<>();
        if (request.getItems() != null) {
            for (OcrImportItem item : request.getItems()) {
                if (item == null || item.getMapId() == null || item.getScore() == null) {
                    continue;
                }
                OcrImportItem cur = best.get(item.getMapId());
                if (cur == null || item.getScore() > cur.getScore()) {
                    best.put(item.getMapId(), item);
                }
            }
        }
        if (best.isEmpty()) {
            throw new IllegalArgumentException("没有可导入的有效数据(请确认已选择地图且分数有效)");
        }
        int maxScore = resolveMaxScore();
        for (OcrImportItem item : best.values()) {
            if (item.getScore() < 100 || item.getScore() > maxScore) {
                throw new IllegalArgumentException("存在超出合理范围的分数(应为 100-" + maxScore + "),请确认后再导入/导出");
            }
        }
        return best;
    }

    /** 读取系统参数中的图片识别最高分:无默认值,未配置或配置无效时明确报错,防止幻觉分数入库 */
    private int resolveMaxScore() {
        Setting setting = settingService.findByKey("ocr_max_score");
        String raw = setting == null ? null : setting.getSettingValue();
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("未配置图片识别最高分,请先在后台「系统参数」中设置 ocr_max_score");
        }
        try {
            int value = Integer.parseInt(raw.trim());
            if (value <= 0) {
                throw new NumberFormatException();
            }
            return value;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("系统参数 ocr_max_score 配置无效,应为正整数");
        }
    }

    private static String blankToDefault(String s, String def) {
        return s == null || s.isBlank() ? def : s;
    }

    /**
     * 自动分配评分类型:
     * 当前赛季的「赛季新图」→ 赛季图;
     * 其他地图按分数分档:最高分-5 分及以内 → 大分图;
     * 再往下 5 分及以内 → 优势图;再往下 5 分及以内 → 一般;其余 → 劣势图。
     */
    private Map<Integer, Integer> assignScoreTypes(List<OcrImportItem> items) {
        Map<Integer, Integer> typeByMapId = new LinkedHashMap<>();
        if (items == null || items.isEmpty()) {
            return typeByMapId;
        }

        List<Integer> newMapIds = seasonMapService.findNewMapIdsByActiveSeason();
        Set<Integer> seasonSet = new HashSet<>(newMapIds == null ? Collections.emptyList() : newMapIds);

        ScoreType seasonType = scoreTypeService.findByName("赛季图");
        ScoreType highType = scoreTypeService.findByName("大分图");
        ScoreType advantageType = scoreTypeService.findByName("优势图");
        ScoreType normalType = scoreTypeService.findByName("一般");
        ScoreType lowType = scoreTypeService.findByName("劣势图");
        ScoreType defaultType = normalType != null ? normalType : highType;

        // 赛季新图 → 赛季图
        if (seasonType != null) {
            for (OcrImportItem item : items) {
                if (seasonSet.contains(item.getMapId())) {
                    typeByMapId.put(item.getMapId(), seasonType.getId());
                }
            }
        }

        // 其他地图:按分数分档(最高分-5 内=大分图,再下 5 内=优势图,再下 5 内=一般,其余=劣势图)
        List<OcrImportItem> regular = items.stream()
                .filter(it -> !seasonSet.contains(it.getMapId()))
                .collect(Collectors.toList());
        int maxScore = regular.stream()
                .mapToInt(it -> it.getScore() == null ? -1 : it.getScore())
                .max()
                .orElse(-1);
        if (maxScore >= 0 && defaultType != null) {
            for (OcrImportItem item : regular) {
                if (item.getScore() == null) {
                    continue;
                }
                int typeId;
                if (item.getScore() >= maxScore - 5) {
                    typeId = highType != null ? highType.getId() : defaultType.getId();
                } else if (item.getScore() >= maxScore - 10) {
                    typeId = advantageType != null ? advantageType.getId() : defaultType.getId();
                } else if (item.getScore() >= maxScore - 15) {
                    typeId = normalType != null ? normalType.getId() : defaultType.getId();
                } else {
                    typeId = lowType != null ? lowType.getId() : defaultType.getId();
                }
                typeByMapId.put(item.getMapId(), typeId);
            }
        }
        return typeByMapId;
    }

    /** 全角数字/字母 → 半角 */
    private static String toHalfWidth(String s) {
        StringBuilder sb = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c >= 0xFF10 && c <= 0xFF19) {
                sb.append((char) (c - 0xFEE0));
            } else if (c >= 0xFF21 && c <= 0xFF3A) {
                sb.append((char) (c - 0xFEE0));
            } else if (c >= 0xFF41 && c <= 0xFF5A) {
                sb.append((char) (c - 0xFEE0));
            } else {
                sb.append(c);
            }
        }
        return sb.toString();
    }

    /** 把词级 OCR 结果按 y 坐标重叠关系聚合成行文本 */
    private static List<String> clusterWordsToLines(List<Word> words) {
        List<List<Word>> clusters = new ArrayList<>();
        List<Word> sorted = new ArrayList<>(words);
        sorted.sort(Comparator.comparingInt(w -> w.getBoundingBox().y));
        for (Word w : sorted) {
            Rectangle b = w.getBoundingBox();
            List<Word> target = null;
            for (int i = clusters.size() - 1; i >= 0; i--) {
                List<Word> cluster = clusters.get(i);
                Rectangle cb = cluster.get(cluster.size() - 1).getBoundingBox();
                // 与簇中最后一个词 y 区间有重叠 → 同一行
                if (b.y <= cb.y + cb.height && cb.y <= b.y + b.height) {
                    target = cluster;
                    break;
                }
            }
            if (target == null) {
                target = new ArrayList<>();
                clusters.add(target);
            }
            target.add(w);
        }
        List<String> result = new ArrayList<>();
        for (List<Word> cluster : clusters) {
            cluster.sort(Comparator.comparingInt(w -> w.getBoundingBox().x));
            StringBuilder sb = new StringBuilder();
            for (Word w : cluster) {
                if (sb.length() > 0) {
                    sb.append(' ');
                }
                sb.append(w.getText());
            }
            result.add(sb.toString());
        }
        return result;
    }

    /** 小图先等比放大,保证 OCR 能识别文字(短边不足 900px 时放大) */
    private static BufferedImage upscaleIfNeeded(BufferedImage src) {
        int minDim = Math.min(src.getWidth(), src.getHeight());
        if (minDim >= 900) {
            return src;
        }
        double scale = 900.0 / minDim;
        int w = Math.max(1, (int) Math.round(src.getWidth() * scale));
        int h = Math.max(1, (int) Math.round(src.getHeight() * scale));
        BufferedImage dst = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = dst.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.setRenderingHint(RenderingHints.KEY_RENDERING, RenderingHints.VALUE_RENDER_QUALITY);
        g.drawImage(src, 0, 0, w, h, null);
        g.dispose();
        return dst;
    }
}
