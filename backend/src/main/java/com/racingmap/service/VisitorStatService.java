package com.racingmap.service;

import com.racingmap.entity.VisitorStat;
import com.racingmap.mapper.VisitorStatMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 访客统计:Redis 实时计数(PV 用 INCR,UV 用 HyperLogLog 按访客 ID 去重),
 * 定时把当日/昨日计数刷入 MySQL,保证统计可持久化。
 * Redis 异常时降级(计数放行、查询回退 MySQL),与项目缓存降级约定一致。
 */
@Service
public class VisitorStatService {

    private static final Logger log = LoggerFactory.getLogger(VisitorStatService.class);
    private static final String PV_KEY_PREFIX = "visit:pv:";
    private static final String UV_KEY_PREFIX = "visit:uv:";
    private static final Duration KEY_TTL = Duration.ofDays(7);
    private static final int RECENT_DAYS = 7;

    @Autowired
    private StringRedisTemplate stringRedisTemplate;

    @Autowired
    private VisitorStatMapper visitorStatMapper;

    /**
     * 记录一次访问:PV 必记,UV 按浏览器访客 ID 去重。返回最新统计供前端直接展示。
     */
    public Map<String, Object> recordVisit(String visitorId) {
        LocalDate today = LocalDate.now();
        String pvKey = PV_KEY_PREFIX + today;
        String uvKey = UV_KEY_PREFIX + today;
        try {
            Long pv = stringRedisTemplate.opsForValue().increment(pvKey);
            if (pv != null && pv == 1L) {
                stringRedisTemplate.expire(pvKey, KEY_TTL);
            }
            if (visitorId != null && !visitorId.isBlank()) {
                stringRedisTemplate.opsForHyperLogLog().add(uvKey, visitorId);
                stringRedisTemplate.expire(uvKey, KEY_TTL);
            }
        } catch (Exception e) {
            // Redis 不可用时降级放行,不影响访问
            log.warn("访客计数失败,降级放行: {}", e.getMessage());
        }
        return getStats();
    }

    /**
     * 今日实时统计 + 最近 N 天 MySQL 历史(管理后台用)。
     */
    public Map<String, Object> getStats() {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("today", readStat(LocalDate.now()));
        result.put("recent", findRecentFromDb());
        return result;
    }

    /**
     * 定时把当日与昨日计数刷入 MySQL,避免跨天时最后几分钟的增量丢失。
     * fixedDelay 5 分钟:MySQL 数据最多滞后一个周期。
     */
    @Scheduled(fixedDelay = 300000, initialDelay = 60000)
    public void flushToMysql() {
        flushDate(LocalDate.now().minusDays(1));
        flushDate(LocalDate.now());
    }

    private void flushDate(LocalDate date) {
        VisitorStat stat = readStat(date);
        if (stat.getPv() == 0 && stat.getUv() == 0) {
            return; // Redis 无该日数据(如重启后丢失),保留 MySQL 已有记录
        }
        try {
            visitorStatMapper.upsert(stat);
        } catch (Exception e) {
            log.error("访客统计写入 MySQL 失败 date={}", date, e);
        }
    }

    /**
     * 优先读 Redis 实时值;Redis 异常时回退 MySQL,MySQL 也无记录则返回零值。
     */
    private VisitorStat readStat(LocalDate date) {
        try {
            String pv = stringRedisTemplate.opsForValue().get(PV_KEY_PREFIX + date);
            Long uv = stringRedisTemplate.opsForHyperLogLog().size(UV_KEY_PREFIX + date);
            VisitorStat stat = new VisitorStat();
            stat.setStatDate(date);
            stat.setPv(pv == null ? 0L : Long.parseLong(pv));
            stat.setUv(uv == null ? 0L : uv);
            return stat;
        } catch (Exception e) {
            log.warn("Redis 读取访客统计失败,回退 MySQL date={}: {}", date, e.getMessage());
            VisitorStat fromDb = visitorStatMapper.findByDate(date);
            if (fromDb != null) {
                return fromDb;
            }
            VisitorStat empty = new VisitorStat();
            empty.setStatDate(date);
            empty.setPv(0L);
            empty.setUv(0L);
            return empty;
        }
    }

    private List<VisitorStat> findRecentFromDb() {
        try {
            return visitorStatMapper.findRecent(RECENT_DAYS);
        } catch (Exception e) {
            log.warn("读取访客历史统计失败: {}", e.getMessage());
            return List.of();
        }
    }
}
