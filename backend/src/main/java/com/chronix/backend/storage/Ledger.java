package com.chronix.backend.storage;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.archive.entity.Archive;
import com.chronix.backend.archive.repository.ArchiveRepository;
import com.chronix.backend.storage.entity.StorageTransaction;
import com.chronix.backend.storage.repository.StorageTransactionRepository;
import com.chronix.backend.study.entity.StudyDate;
import com.chronix.backend.study.repository.TicketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(propagation = Propagation.MANDATORY)
public class Ledger {
    private final Accounts accounts;
    private final ArchiveRepository archives;
    private final TicketRepository tickets;
    private final StorageTransactionRepository transactions;

    public record Statement(BigDecimal balance, List<StorageTransaction> history) {}

    @Transactional(readOnly = true)
    public Statement statement(long id) {
        accounts.get(id);
        var history = transactions.findByAccountIdOrderByIdDesc(id);
        var balance = history.stream().map(StorageTransaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Statement(balance, history);
    }

    public void complete(Archive archive) {
        append(archive.getAccountId(), archive.getId(), null, "ARCHIVE_CREDIT",
                tickets.total(archive.getId(), null));
    }

    public void change(long id, StudyDate day, BigDecimal delta, boolean added) {
        if (delta.signum() == 0) return;
        if (day.getArchiveId() != null && !archives.findById(day.getArchiveId()).orElseThrow().isCompleted()) {
            return;
        }
        String kind = added && day.getWeekId() != null ? "WEEK_CREDIT" : "ADJUSTMENT";
        append(id, day.getArchiveId(), day.getWeekId(), kind, delta);
    }

    public BigDecimal charge(long id, long weekId) {
        append(id, null, weekId, "WEEKLY_FEE", BigDecimal.TEN.negate());
        return transactions.balance(id);
    }

    private void append(long id, Long archive, Long week, String kind, BigDecimal amount) {
        var row = new StorageTransaction();
        row.setAccountId(id);
        row.setArchiveId(archive);
        row.setWeekId(week);
        row.setKind(kind);
        row.setAmount(amount);
        transactions.save(row);
    }
}
