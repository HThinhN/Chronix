package com.chronix.backend.challenge;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.storage.Ledger;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

@Service
@RequiredArgsConstructor
public class CloseWeek {
    private final Accounts accounts;
    private final Weeks weeks;
    private final Ledger ledger;

    public record Result(long weekId, String status, BigDecimal balance, boolean charged) {}

    @Transactional
    public Result close(long id, long weekId) {
        var account = accounts.lock(id);
        var week = weeks.get(id, weekId);
        // A retry after a fatal close must still be safe.
        if (week.isClosed()) {
            return new Result(weekId, account.getStatus(), ledger.statement(id).balance(), false);
        }
        accounts.requireActive(account);
        week.setClosed(true);
        BigDecimal balance = ledger.charge(id, weekId);
        if (balance.signum() < 0) account.setStatus("DEAD");
        return new Result(weekId, account.getStatus(), balance, true);
    }
}
