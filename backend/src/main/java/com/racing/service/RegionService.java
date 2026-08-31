package com.racing.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.racing.dto.RegionDto;
import com.racing.entity.MapInfo;
import com.racing.entity.Region;
import com.racing.mapper.MapInfoMapper;
import com.racing.mapper.RegionMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class RegionService {

    private final RegionMapper regionMapper;
    private final MapInfoMapper mapInfoMapper;

    public RegionService(RegionMapper regionMapper, MapInfoMapper mapInfoMapper) {
        this.regionMapper = regionMapper;
        this.mapInfoMapper = mapInfoMapper;
    }

    public List<RegionDto> getAll() {
        return regionMapper.selectList(null).stream().map(this::toDto).toList();
    }

    public RegionDto getById(Long id) {
        Region r = regionMapper.selectById(id);
        if (r == null) {
            throw new RuntimeException("Region not found: " + id);
        }
        return toDto(r);
    }

    @Transactional
    public RegionDto create(RegionDto dto) {
        Region r = new Region(dto.getName());
        regionMapper.insert(r);
        return toDto(r);
    }

    @Transactional
    public RegionDto update(Long id, RegionDto dto) {
        Region r = regionMapper.selectById(id);
        if (r == null) {
            throw new RuntimeException("Region not found: " + id);
        }
        r.setName(dto.getName());
        regionMapper.updateById(r);
        return toDto(r);
    }

    @Transactional
    public void delete(Long id) {
        Region r = regionMapper.selectById(id);
        if (r == null) {
            throw new RuntimeException("Region not found: " + id);
        }
        Long mapCount = mapInfoMapper.selectCount(
                new LambdaQueryWrapper<MapInfo>().eq(MapInfo::getRegionId, id));
        if (mapCount > 0) {
            throw new RuntimeException("该地区下还有地图，无法删除");
        }
        regionMapper.deleteById(id);
    }

    public RegionDto toDto(Region r) {
        return new RegionDto(r.getId(), r.getName());
    }
}
