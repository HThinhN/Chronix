package com.chronix.backend;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.archive.Archives;
import com.chronix.backend.archive.entity.Archive;
import com.chronix.backend.archive.repository.ArchiveRepository;
import com.chronix.backend.challenge.Weeks;
import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.challenge.repository.ChallengeWeekRepository;
import com.chronix.backend.common.PeriodRange;
import com.chronix.backend.storage.Ledger;
import com.chronix.backend.storage.entity.StorageTransaction;
import com.chronix.backend.storage.repository.StorageTransactionRepository;
import com.chronix.backend.study.Entries;
import com.chronix.backend.study.entity.StudyDate;
import com.chronix.backend.study.repository.StudyDateRepository;
import com.chronix.backend.study.repository.TicketRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class WorkflowApiTests {
    private final Accounts accounts = mock(Accounts.class);
    private final ArchiveRepository archives = mock(ArchiveRepository.class);
    private final ChallengeWeekRepository weeks = mock(ChallengeWeekRepository.class);
    private final TicketRepository tickets = mock(TicketRepository.class);
    private final StorageTransactionRepository history = mock(StorageTransactionRepository.class);
    private final Ledger ledger = new Ledger(accounts, archives, tickets, history);
    private final PeriodRange range = new PeriodRange(LocalDate.of(2026, 12, 5), LocalDate.of(2026, 12, 1));

    @Test
    void archiveCreditsOnceAndCorrectionsUseOnlyTheDifference() {
        Archive archive = mock(Archive.class);
        when(archive.getId()).thenReturn(5L);
        when(archive.getAccountId()).thenReturn(1L);
        when(archive.isCompleted()).thenReturn(false, false, true, true);
        when(archives.findByAccountId(1)).thenReturn(Optional.of(archive));
        when(archives.findById(5L)).thenReturn(Optional.of(archive));
        when(tickets.total(5L, null)).thenReturn(BigDecimal.TEN);
        var day = new StudyDate();
        day.setArchiveId(5L);
        ledger.change(1, day, BigDecimal.TEN, true);
        verifyNoInteractions(history);
        var service = new Archives(accounts, archives, ledger);
        service.complete(1);
        service.complete(1);
        ledger.change(1, day, BigDecimal.ONE.negate(), false);
        var rows = org.mockito.ArgumentCaptor.forClass(StorageTransaction.class);
        verify(history, times(2)).save(rows.capture());
        assertEquals("ARCHIVE_CREDIT", rows.getAllValues().getFirst().getKind());
        assertEquals(BigDecimal.TEN, rows.getAllValues().getFirst().getAmount());
        assertEquals("ADJUSTMENT", rows.getValue().getKind());
        assertEquals(BigDecimal.ONE.negate(), rows.getValue().getAmount());
    }

    @Test
    void requireCompletionAndOnlyOneOpenWeek() {
        var service = new Weeks(accounts, archives, weeks);
        var archive = new Archive();
        when(archives.findByAccountId(1)).thenReturn(Optional.of(archive));
        assertThrows(ResponseStatusException.class, () -> service.create(1, range));
        archive.setCompleted(true);
        var previous = new ChallengeWeek();
        previous.setWeekNumber(1);
        when(weeks.findFirstByAccountIdOrderByWeekNumberDesc(1)).thenReturn(Optional.of(previous));
        assertThrows(ResponseStatusException.class, () -> service.create(1, range));
        previous.setClosed(true);
        when(weeks.save(any())).thenAnswer(call -> call.getArgument(0));
        var next = service.create(1, range);
        assertEquals(2, next.getWeekNumber());
        assertEquals(range.endDate(), next.getEndDate());
        assertFalse(next.isClosed());
    }

    @Test
    void cannotDeleteAnotherProfilesDate() {
        var dates = mock(StudyDateRepository.class);
        var day = new StudyDate();
        day.setWeekId(3L);
        when(dates.findById(5L)).thenReturn(Optional.of(day));
        var week = new ChallengeWeek();
        week.setAccountId(2L);
        when(weeks.findById(3L)).thenReturn(Optional.of(week));
        var entries = new Entries(accounts, mock(Archives.class), weeks, dates, tickets, ledger);
        assertThrows(ResponseStatusException.class, () -> entries.removeDay(1, 5));
        verify(dates, never()).delete(any());
        verifyNoInteractions(history);
    }
}
