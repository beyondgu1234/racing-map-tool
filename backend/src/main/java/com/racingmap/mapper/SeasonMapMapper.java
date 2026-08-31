package com.racingmap.mapper;

import com.racingmap.entity.SeasonMap;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.util.List;

@Mapper
public interface SeasonMapMapper {

    List<SeasonMap> findBySeasonId(Integer seasonId);

    SeasonMap findBySeasonAndMap(@Param("seasonId") Integer seasonId, @Param("mapId") Integer mapId);

    /** 当前激活赛季中标记为「赛季新图」的地图 id 列表 */
    List<Integer> findNewMapIdsByActiveSeason();

    int insert(SeasonMap seasonMap);

    int update(SeasonMap seasonMap);

    int upsert(SeasonMap seasonMap);

    int deleteById(Integer id);
}
