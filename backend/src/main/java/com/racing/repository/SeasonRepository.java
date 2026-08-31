package com.racing.repository;

import com.racing.entity.Season;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import java.util.Optional;

public interface SeasonRepository extends JpaRepository<Season, Long> {
    Optional<Season> findByIsCurrentTrue();

    @Modifying
    @Query("UPDATE Season s SET s.isCurrent = false WHERE s.isCurrent = true")
    void clearCurrentSeason();
}