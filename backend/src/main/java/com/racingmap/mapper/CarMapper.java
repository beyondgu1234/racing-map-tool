package com.racingmap.mapper;

import com.racingmap.entity.Car;
import org.apache.ibatis.annotations.*;

import java.util.List;

@Mapper
public interface CarMapper {

    List<Car> findAll(@Param("onlyWithHighScore") boolean onlyWithHighScore);

    Car findById(Integer id);

    Car findByName(String name);

    List<Car> findByGroupId(Integer groupId);

    List<Car> searchByName(String keyword);

    int insert(Car car);

    int update(Car car);

    int deleteById(Integer id);
}
