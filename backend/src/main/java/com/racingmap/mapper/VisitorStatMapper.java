package com.racingmap.mapper;

import com.racingmap.entity.VisitorStat;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

import java.time.LocalDate;
import java.util.List;

@Mapper
public interface VisitorStatMapper {

    int upsert(VisitorStat stat);

    VisitorStat findByDate(@Param("statDate") LocalDate statDate);

    List<VisitorStat> findRecent(@Param("limit") int limit);
}
