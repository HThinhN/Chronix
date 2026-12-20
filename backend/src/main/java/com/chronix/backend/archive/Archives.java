package com.chronix.backend.archive;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.archive.entity.Archive;
import com.chronix.backend.archive.repository.ArchiveRepository;
import com.chronix.backend.common.PeriodRange;
import com.chronix.backend.storage.Ledger;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class Archives {
    private final Accounts accounts;
    private final ArchiveRepository archives;
    private final Ledger ledger;

    public Archive get(long id) {
        return archives.findByAccountId(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    @Transactional
    public Archive save(long id, PeriodRange range) {
        accounts.editable(id);
        Archive archive = archives.findByAccountId(id).orElseGet(Archive::new);
        archive.setAccountId(id);
        archive.setStartDate(range.startDate());
        archive.setEndDate(range.endDate());
        return archives.save(archive);
    }

    @Transactional
    public Archive complete(long id) {
        accounts.editable(id);
        Archive archive = get(id);
        if (!archive.isCompleted()) {
            archive.setCompleted(true);
            ledger.complete(archive);
        }
        return archive;
    }
}
