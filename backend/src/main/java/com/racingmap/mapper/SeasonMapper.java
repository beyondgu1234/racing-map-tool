package com.racingmap.mapper;

import com.racingmap.entity.Season;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SeasonMapper {

    List<Season> findAll();

    Season findById(Integer id);

    Season findByName(String name);

    Season findActive();

    int insert(Season season);

    int update(Season season);

    int deleteById(Integer id);

    int clearActive();

    int setActive(@Param("id") Integer id);
}
