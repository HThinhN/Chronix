package com.chronix.backend.study.repository;

import com.chronix.backend.study.entity.StudyDate;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudyDateRepository extends JpaRepository<StudyDate, Long> {
    java.util.List<StudyDate> findByArchiveIdOrderByStudyDate(long archiveId);
    java.util.List<StudyDate> findByWeekIdOrderByStudyDate(long weekId);
}
