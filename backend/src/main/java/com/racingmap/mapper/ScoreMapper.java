package com.racingmap.mapper;

import com.racingmap.entity.Score;
import com.racingmap.dto.CarTierPair;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface ScoreMapper {

    List<Score> findAll();

    Score findById(Integer id);

    List<Score> findByCarIdAndTier(@Param("carId") Integer carId, @Param("tier") Integer tier);

    List<Score> findByMapId(Integer mapId);

    /**
     * 查询多辆车(含阶数)的全部评分行
     */
    List<Score> findAllByPairs(@Param("pairs") List<CarTierPair> pairs);

    /**
     * 查询多辆车(含阶数)的高分评分行
     */
    List<Score> findHighScoreByPairs(@Param("pairs") List<CarTierPair> pairs);

    int insert(Score score);

    int upsert(Score score);

    int update(Score score);

    int updateScoreTypeByIds(@Param("ids") List<Integer> ids, @Param("scoreTypeId") Integer scoreTypeId);

    /** 按地图集合批量设置评分类型 */
    int updateScoreTypeByMapIds(@Param("mapIds") List<Integer> mapIds, @Param("scoreTypeId") Integer scoreTypeId);

    /** 将指定类型的地图不在给定集合内的分数改为目标类型 */
    int updateScoreTypeByMapIdsNotIn(
            @Param("mapIds") List<Integer> mapIds,
            @Param("fromTypeId") Integer fromTypeId,
            @Param("toTypeId") Integer toTypeId);

    int deleteById(Integer id);

    int deleteByIds(@Param("ids") List<Integer> ids);

    Score findByCarIdMapIdTier(@Param("carId") Integer carId, @Param("mapId") Integer mapId, @Param("tier") Integer tier);
}
