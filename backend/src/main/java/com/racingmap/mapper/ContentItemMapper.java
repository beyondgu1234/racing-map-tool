package com.racingmap.mapper;

import com.racingmap.entity.ContentItem;
import org.apache.ibatis.annotations.Mapper;

import java.util.List;

@Mapper
public interface ContentItemMapper {

    List<ContentItem> findEnabledByType(String type);

    List<ContentItem> findAll();

    ContentItem findById(Integer id);

    int insert(ContentItem item);

    int update(ContentItem item);

    int deleteById(Integer id);
}
