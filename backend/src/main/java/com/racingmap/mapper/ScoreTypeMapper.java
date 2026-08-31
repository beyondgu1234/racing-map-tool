package com.racingmap.mapper;

import com.racingmap.entity.ScoreType;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface ScoreTypeMapper {

    List<ScoreType> findAll();

    ScoreType findById(Integer id);

    ScoreType findByName(String name);

    int insert(ScoreType scoreType);

    int update(ScoreType scoreType);

    int deleteById(Integer id);
}
