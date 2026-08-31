package com.racingmap.service;

import com.racingmap.entity.ContentItem;
import com.racingmap.mapper.ContentItemMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Set;

@Service
public class ContentItemService {

    private static final Set<String> TYPES = Set.of("announcement", "update");

    @Autowired
    private ContentItemMapper contentItemMapper;

    /** 前台展示:仅返回启用中的内容 */
    @Cacheable(value = "contents", key = "#type")
    public List<ContentItem> findEnabledByType(String type) {
        return contentItemMapper.findEnabledByType(type);
    }

    /** 后台管理:返回全部内容 */
    @Cacheable(value = "contents", key = "'all'")
    public List<ContentItem> findAll() {
        return contentItemMapper.findAll();
    }

    @CacheEvict(value = "contents", allEntries = true)
    public int insert(ContentItem item) {
        validate(item);
        return contentItemMapper.insert(item);
    }

    @CacheEvict(value = "contents", allEntries = true)
    public int update(ContentItem item) {
        validate(item);
        if (item.getId() == null || contentItemMapper.findById(item.getId()) == null) {
            throw new IllegalArgumentException("内容不存在");
        }
        return contentItemMapper.update(item);
    }

    @CacheEvict(value = "contents", allEntries = true)
    public int deleteById(Integer id) {
        if (id == null || contentItemMapper.findById(id) == null) {
            throw new IllegalArgumentException("内容不存在");
        }
        return contentItemMapper.deleteById(id);
    }

    private void validate(ContentItem item) {
        if (item == null || item.getType() == null || !TYPES.contains(item.getType())) {
            throw new IllegalArgumentException("类型必须是 announcement(公告)或 update(更新记录)");
        }
        if (item.getTitle() == null || item.getTitle().isBlank()) {
            throw new IllegalArgumentException("标题不能为空");
        }
        if (item.getContent() == null || item.getContent().isBlank()) {
            throw new IllegalArgumentException("内容不能为空");
        }
    }
}
