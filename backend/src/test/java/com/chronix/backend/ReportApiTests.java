package com.chronix.backend;

import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.statistics.Reports;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReportApiTests {
    private final LocalDate day = LocalDate.of(2026, 12, 1);

    @Test
    void unfinishedArchiveCountsAsLearningOnly() {
        var report = Reports.summarize(List.of(new Reports.Group(day, null, false, 1, BigDecimal.ONE)), List.of());
        assertEquals(BigDecimal.ONE, report.learned());
        assertEquals(BigDecimal.ZERO, report.balance());
        assertEquals(BigDecimal.ZERO, report.weeklyAverage());
    }

    @Test
    void mergesDatesAndIncludesEmptyClosedWeeksInAverage() {
        var closed = mock(ChallengeWeek.class);
        when(closed.getId()).thenReturn(1L);
        when(closed.isClosed()).thenReturn(true);
        var empty = mock(ChallengeWeek.class);
        when(empty.getId()).thenReturn(2L);
        when(empty.isClosed()).thenReturn(true);
        var open = mock(ChallengeWeek.class);
        when(open.getId()).thenReturn(3L);
        var report = Reports.summarize(List.of(
                new Reports.Group(day, null, true, 2, BigDecimal.TEN),
                new Reports.Group(day, 1L, false, 1, new BigDecimal("2.01")),
                new Reports.Group(day.plusDays(1), 3L, false, 1, BigDecimal.ONE)),
                List.of(closed, empty, open));
        assertEquals(2, report.activeDays());
        assertEquals(3, report.daily().getLast().tickets());
        assertEquals(new BigDecimal("6.51"), report.dailyAverage());
        assertEquals(new BigDecimal("1.01"), report.weeklyAverage());
        assertEquals(new BigDecimal("-6.99"), report.balance());
        assertSame(open, report.weekly().getFirst().week());
    }
}
