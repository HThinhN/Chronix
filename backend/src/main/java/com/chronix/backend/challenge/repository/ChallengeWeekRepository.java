package com.chronix.backend.challenge.repository;

import com.chronix.backend.challenge.entity.ChallengeWeek;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ChallengeWeekRepository extends JpaRepository<ChallengeWeek, Long> {
    java.util.List<ChallengeWeek> findByAccountIdOrderByWeekNumber(long accountId);
    java.util.Optional<ChallengeWeek> findFirstByAccountIdOrderByWeekNumberDesc(long accountId);
}
