package com.chronix.backend.challenge;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.archive.repository.ArchiveRepository;
import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.challenge.repository.ChallengeWeekRepository;
import com.chronix.backend.common.PeriodRange;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class Weeks {
    private final Accounts accounts;
    private final ArchiveRepository archives;
    private final ChallengeWeekRepository weeks;

    public List<ChallengeWeek> list(long id) {
        accounts.get(id);
        return weeks.findByAccountIdOrderByWeekNumber(id);
    }

    @Transactional
    public ChallengeWeek create(long id, PeriodRange range) {
        accounts.editable(id);
        if (!archives.findByAccountId(id).map(a -> a.isCompleted()).orElse(false)) {
            throw new ResponseStatusException(CONFLICT, "Complete Archive first");
        }
        var last = weeks.findFirstByAccountIdOrderByWeekNumberDesc(id);
        if (last.isPresent() && !last.get().isClosed()) {
            throw new ResponseStatusException(CONFLICT, "Close the current week first");
        }
        var week = new ChallengeWeek();
        week.setAccountId(id);
        week.setWeekNumber(last.map(w -> w.getWeekNumber() + 1).orElse(1));
        return save(week, range);
    }

    public ChallengeWeek get(long id, long weekId) {
        return weeks.findById(weekId).filter(w -> w.getAccountId() == id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    @Transactional
    public ChallengeWeek edit(long id, long weekId, PeriodRange range) {
        accounts.editable(id);
        return save(get(id, weekId), range);
    }

    private ChallengeWeek save(ChallengeWeek week, PeriodRange range) {
        week.setStartDate(range.startDate());
        week.setEndDate(range.endDate());
        return weeks.save(week);
    }
}
