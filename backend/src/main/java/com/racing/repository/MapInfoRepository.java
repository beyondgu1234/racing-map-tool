package com.racing.repository;

import com.racing.entity.MapInfo;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MapInfoRepository extends JpaRepository<MapInfo, Long> {
    List<MapInfo> findBySeasonId(Long seasonId);
    void deleteBySeasonId(Long seasonId);
}