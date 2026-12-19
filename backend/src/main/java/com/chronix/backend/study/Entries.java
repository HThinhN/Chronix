package com.chronix.backend.study;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.archive.Archives;
import com.chronix.backend.challenge.repository.ChallengeWeekRepository;
import com.chronix.backend.storage.Ledger;
import com.chronix.backend.study.entity.StudyDate;
import com.chronix.backend.study.entity.Ticket;
import com.chronix.backend.study.repository.StudyDateRepository;
import com.chronix.backend.study.repository.TicketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
@Transactional
public class Entries {
    private static final BigDecimal MAX_TOTAL = new BigDecimal("90071992547409.91");
    private final Accounts accounts;
    private final Archives archives;
    private final ChallengeWeekRepository weeks;
    private final StudyDateRepository dates;
    private final TicketRepository tickets;
    private final Ledger ledger;

    public record Day(StudyDate date, List<Ticket> tickets) {}

    private static ResponseStatusException missing() {
        return new ResponseStatusException(NOT_FOUND);
    }

    private Long archiveId(long id, Long weekId) {
        if (weekId == null) return archives.get(id).getId();
        weeks.findById(weekId).filter(w -> w.getAccountId() == id).orElseThrow(Entries::missing);
        return null;
    }

    public List<Day> list(long id, Long weekId) {
        Long archive = archiveId(id, weekId);
        var days = weekId == null ? dates.findByArchiveIdOrderByStudyDate(archive)
                : dates.findByWeekIdOrderByStudyDate(weekId);
        return days.stream().map(d -> new Day(d, tickets.findByStudyDateIdOrderById(d.getId()))).toList();
    }

    private StudyDate owned(long id, long dateId) {
        StudyDate day = dates.findById(dateId).orElseThrow(Entries::missing);
        Long archive = archiveId(id, day.getWeekId());
        if (!java.util.Objects.equals(archive, day.getArchiveId())) throw missing();
        return day;
    }

    public StudyDate create(long id, Long weekId, LocalDate value) {
        accounts.editable(id);
        StudyDate day = new StudyDate();
        day.setArchiveId(archiveId(id, weekId));
        day.setWeekId(weekId);
        day.setStudyDate(value);
        return dates.saveAndFlush(day);
    }

    public StudyDate rename(long id, long dateId, LocalDate value) {
        accounts.editable(id);
        StudyDate day = owned(id, dateId);
        day.setStudyDate(value);
        return dates.saveAndFlush(day);
    }

    public void removeDay(long id, long dateId) {
        accounts.editable(id);
        StudyDate day = owned(id, dateId);
        BigDecimal removed = tickets.findByStudyDateIdOrderById(dateId).stream()
                .map(Ticket::getHours).reduce(BigDecimal.ZERO, BigDecimal::add);
        ledger.change(id, day, removed.negate(), false);
        dates.delete(day);
    }

    private Ticket ticket(long dateId, long ticketId) {
        return tickets.findById(ticketId).filter(t -> t.getStudyDateId() == dateId)
                .orElseThrow(Entries::missing);
    }

    public Ticket save(long id, long dateId, Long ticketId, String name, BigDecimal hours) {
        accounts.editable(id);
        StudyDate day = owned(id, dateId);
        Ticket ticket = ticketId == null ? new Ticket() : ticket(dateId, ticketId);
        BigDecimal previous = ticketId == null ? BigDecimal.ZERO : ticket.getHours();
        BigDecimal total = tickets.total(day.getArchiveId(), day.getWeekId());
        if (total.subtract(previous).add(hours).compareTo(MAX_TOTAL) > 0) {
            throw new ResponseStatusException(BAD_REQUEST, "Period total exceeds precision limit");
        }
        ticket.setStudyDateId(dateId);
        ticket.setName(name);
        ticket.setHours(hours);
        ledger.change(id, day, hours.subtract(previous), ticketId == null);
        return tickets.save(ticket);
    }

    public void removeTicket(long id, long dateId, long ticketId) {
        accounts.editable(id);
        StudyDate day = owned(id, dateId);
        Ticket ticket = ticket(dateId, ticketId);
        ledger.change(id, day, ticket.getHours().negate(), false);
        tickets.delete(ticket);
    }
}
