package com.chronix.backend.study.repository;

import com.chronix.backend.study.entity.Ticket;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TicketRepository extends JpaRepository<Ticket, Long> {
    java.util.List<Ticket> findByStudyDateIdOrderById(long studyDateId);

    @org.springframework.data.jpa.repository.Query("""
            select coalesce(sum(t.hours), 0) from Ticket t, StudyDate d
            where t.studyDateId = d.id and (d.archiveId = :archive or d.weekId = :week)
            """)
    java.math.BigDecimal total(Long archive, Long week);
}
