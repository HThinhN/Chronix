package com.chronix.backend.statistics;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.challenge.repository.ChallengeWeekRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
public class Reports {
    private final Accounts accounts;
    private final JdbcTemplate jdbc;
    private final ChallengeWeekRepository weeks;

    public record Daily(LocalDate date, long tickets, BigDecimal earned) {}
    public record Weekly(ChallengeWeek week, BigDecimal earned, BigDecimal fee,
                         BigDecimal net, BigDecimal balance) {}
    public record Rank(long id, String name, String status, BigDecimal learned, int activeDays) {}
    public record Report(BigDecimal learned, int activeDays, long tickets, int totalWeeks, int closedWeeks,
                         BigDecimal dailyAverage, BigDecimal weeklyAverage, BigDecimal archiveCredit,
                         BigDecimal balance, List<Daily> daily, List<Weekly> weekly) {}
    public record Group(LocalDate date, Long weekId, boolean eligible, long count, BigDecimal hours) {}

    private static final String STUDY = """
            from study_dates d
            join tickets t on t.study_date_id = d.id
            left join archives a on a.id = d.archive_id
            left join challenge_weeks w on w.id = d.week_id
            """;

    public List<Rank> ranking() {
        return jdbc.query("""
                select p.id, p.name, p.status, coalesce(r.learned, 0), coalesce(r.days, 0)
                from accounts p left join (
                    select coalesce(a.account_id, w.account_id) owner_id,
                           sum(t.hours) learned, count(distinct d.study_date) days
                """ + STUDY + """
                    group by coalesce(a.account_id, w.account_id)
                ) r on p.id = r.owner_id
                order by 4 desc, 5 desc, p.id
                """, (rs, n) -> new Rank(rs.getLong(1), rs.getString(2), rs.getString(3),
                rs.getBigDecimal(4), rs.getInt(5)));
    }

    public Report report(long id) {
        accounts.get(id);
        var groups = jdbc.query("""
                select d.study_date, d.week_id, a.completed, count(*), sum(t.hours)
                """ + STUDY + """
                where coalesce(a.account_id, w.account_id) = ?
                group by d.study_date, d.week_id, a.completed
                """, (rs, n) -> new Group(rs.getObject(1, LocalDate.class), rs.getObject(2, Long.class),
                rs.getBoolean(3), rs.getLong(4), rs.getBigDecimal(5)), id);
        return summarize(groups, weeks.findByAccountIdOrderByWeekNumber(id));
    }

    private static BigDecimal average(BigDecimal total, int count) {
        return count == 0 ? BigDecimal.ZERO : total.divide(BigDecimal.valueOf(count), 2, RoundingMode.HALF_UP);
    }

    public static Report summarize(List<Group> groups, List<ChallengeWeek> weeks) {
        Map<LocalDate, Daily> days = new TreeMap<>(Comparator.reverseOrder());
        Map<Long, BigDecimal> earnings = new HashMap<>();
        BigDecimal learned = BigDecimal.ZERO;
        BigDecimal credit = BigDecimal.ZERO;
        long tickets = 0;
        for (Group group : groups) {
            learned = learned.add(group.hours());
            tickets += group.count();
            days.merge(group.date(), new Daily(group.date(), group.count(), group.hours()),
                    (a, b) -> new Daily(a.date(), a.tickets() + b.tickets(), a.earned().add(b.earned())));
            if (group.weekId() != null) earnings.merge(group.weekId(), group.hours(), BigDecimal::add);
            else if (group.eligible()) credit = credit.add(group.hours());
        }

        var rows = new ArrayList<Weekly>();
        BigDecimal balance = credit;
        BigDecimal closedHours = BigDecimal.ZERO;
        int closed = 0;
        for (var week : weeks) {
            BigDecimal earned = earnings.getOrDefault(week.getId(), BigDecimal.ZERO);
            BigDecimal fee = week.isClosed() ? BigDecimal.TEN : BigDecimal.ZERO;
            if (week.isClosed()) {
                closed++;
                closedHours = closedHours.add(earned);
            }
            BigDecimal net = earned.subtract(fee);
            balance = balance.add(net);
            rows.add(new Weekly(week, earned, fee, net, balance));
        }
        return new Report(learned, days.size(), tickets, weeks.size(), closed, average(learned, days.size()),
                average(closedHours, closed), credit, balance, List.copyOf(days.values()), rows.reversed());
    }
}
