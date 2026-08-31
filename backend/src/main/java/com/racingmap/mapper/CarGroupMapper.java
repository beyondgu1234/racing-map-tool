package com.racingmap.mapper;

import com.racingmap.entity.CarGroup;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface CarGroupMapper {

    List<CarGroup> findAll();

    CarGroup findById(Integer id);

    CarGroup findByName(String name);

    int insert(CarGroup group);

    int update(CarGroup group);

    int deleteById(Integer id);
}
