package com.racingmap.mapper;

import com.racingmap.entity.GameMap;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface MapMapper {

    List<GameMap> findAll();

    GameMap findById(Integer id);

    GameMap findByName(String name);

    GameMap findByNameAndRegion(@Param("name") String name, @Param("region") String region);

    List<GameMap> searchByName(String keyword);

    int insert(GameMap gameMap);

    int update(GameMap gameMap);

    int deleteById(Integer id);
}
