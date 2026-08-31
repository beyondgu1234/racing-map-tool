package com.racingmap.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

import java.time.Duration;

/**
 * 查询接口限流:按客户端 IP + 接口分组做 Redis 固定窗口计数(60 秒),
 * 超限返回 429。Redis 异常时放行(与项目缓存降级约定一致)。
 */
@Component
public class RateLimitInterceptor implements HandlerInterceptor {

    private static final Logger log = LoggerFactory.getLogger(RateLimitInterceptor.class);
    private static final int SC_TOO_MANY_REQUESTS = 429;

    @Value("${ratelimit.default-per-minute:120}")
    private int defaultPerMinute;
    @Value("${ratelimit.team-per-minute:20}")
    private int teamPerMinute;
    @Value("${ratelimit.ocr-per-minute:5}")
    private int ocrPerMinute;
    @Value("${ratelimit.login-per-minute:10}")
    private int loginPerMinute;

    @Autowired
    private StringRedisTemplate stringRedisTemplate;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        String uri = request.getRequestURI();
        String bucket = resolveBucket(uri);
        int limit = limitOf(bucket);
        if (limit <= 0) {
            return true;
        }
        String key = "rl:" + bucket + ":" + clientIp(request);
        try {
            Long count = stringRedisTemplate.opsForValue().increment(key);
            if (count != null && count == 1L) {
                stringRedisTemplate.expire(key, Duration.ofSeconds(60));
            }
            if (count != null && count > limit) {
                response.setStatus(SC_TOO_MANY_REQUESTS);
                response.setContentType("application/json;charset=UTF-8");
                response.getWriter().write("{\"message\":\"请求过于频繁,请稍后再试\"}");
                return false;
            }
        } catch (Exception e) {
            // Redis 不可用时降级放行,避免限流故障导致全站不可用
            log.warn("限流计数失败,放行请求 uri={}: {}", uri, e.getMessage());
        }
        return true;
    }

    private String resolveBucket(String uri) {
        if (uri.contains("/api/scores/ban/ocr")) {
            return "ocr";
        }
        if (uri.contains("/api/scores/team")) {
            return "team";
        }
        if (uri.contains("/api/auth/login")) {
            return "login";
        }
        return "default";
    }

    private int limitOf(String bucket) {
        return switch (bucket) {
            case "ocr" -> ocrPerMinute;
            case "team" -> teamPerMinute;
            case "login" -> loginPerMinute;
            default -> defaultPerMinute;
        };
    }

    private String clientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            int comma = forwarded.indexOf(',');
            return (comma > 0 ? forwarded.substring(0, comma) : forwarded).trim();
        }
        return request.getRemoteAddr();
    }
}
