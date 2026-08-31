package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.MapInfoDto;
import com.racing.entity.MapInfo;
import com.racing.entity.VehicleBigMap;
import com.racing.mapper.MapInfoMapper;
import com.racing.mapper.VehicleBigMapMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class AdminMapService {

    private final MapInfoMapper mapInfoMapper;
    private final VehicleBigMapMapper bindingMapper;

    public AdminMapService(MapInfoMapper mapInfoMapper,
                            VehicleBigMapMapper bindingMapper) {
        this.mapInfoMapper = mapInfoMapper;
        this.bindingMapper = bindingMapper;
    }

    public List<MapInfoDto> getAll() {
        return mapInfoMapper.selectList(null).stream().map(this::toDto).toList();
    }

    public List<MapInfoDto> getBySeasonId(Long seasonId) {
        return mapInfoMapper.selectList(
                new LambdaQueryWrapper<MapInfo>().eq(MapInfo::getSeasonId, seasonId))
                .stream().map(this::toDto).toList();
    }

    public MapInfoDto getById(Long id) {
        MapInfo m = mapInfoMapper.selectById(id);
        if (m == null) {
            throw new RuntimeException("Map not found: " + id);
        }
        return toDto(m);
    }

    @Transactional
    public MapInfoDto create(MapInfoDto dto) {
        MapInfo m = new MapInfo();
        m.setName(dto.getName());
        m.setSeasonId(dto.getSeasonId());
        m.setRegionId(dto.getRegionId());
        m.setIsBigPoint(true);
        mapInfoMapper.insert(m);
        return toDto(m);
    }

    @Transactional
    public MapInfoDto update(Long id, MapInfoDto dto) {
        MapInfo m = mapInfoMapper.selectById(id);
        if (m == null) {
            throw new RuntimeException("Map not found: " + id);
        }
        m.setName(dto.getName());
        m.setSeasonId(dto.getSeasonId());
        m.setRegionId(dto.getRegionId());
        m.setIsBigPoint(true);
        mapInfoMapper.updateById(m);
        return toDto(m);
    }

    @Transactional
    public void delete(Long id) {
        MapInfo m = mapInfoMapper.selectById(id);
        if (m == null) {
            throw new RuntimeException("Map not found: " + id);
        }
        bindingMapper.delete(new LambdaQueryWrapper<VehicleBigMap>().eq(VehicleBigMap::getMapId, id));
        mapInfoMapper.deleteById(id);
    }

    public MapInfoDto toDto(MapInfo m) {
        MapInfoDto dto = new MapInfoDto();
        dto.setId(m.getId());
        dto.setName(m.getName());
        dto.setSeasonId(m.getSeasonId());
        dto.setRegionId(m.getRegionId());
        dto.setIsBigPoint(m.getIsBigPoint());
        return dto;
    }
}
