package com.chronix.backend.account;

import com.chronix.backend.account.entity.Account;
import com.chronix.backend.account.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class Accounts {
    private final AccountRepository accounts;

    public List<Account> list() {
        return accounts.findAll(Sort.by("id"));
    }

    public Account get(long id) {
        return accounts.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    // Serialize all changes to a profile, including changes to different periods.
    public Account lock(long id) {
        return accounts.findOneById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    public Account editable(long id) {
        Account account = lock(id);
        requireActive(account);
        return account;
    }

    public void requireActive(Account account) {
        if (!"ACTIVE".equals(account.getStatus())) {
            throw new ResponseStatusException(FORBIDDEN, "Profile is read-only");
        }
    }

    @Transactional
    public Account register(String name, String avatar) {
        Account account = new Account();
        try {
            account.setName(name);
        } catch (IllegalArgumentException invalid) {
            throw new ResponseStatusException(BAD_REQUEST, invalid.getMessage());
        }
        account.setAvatar(avatar == null || avatar.isBlank() ? "default" : avatar);
        account.setStatus("ACTIVE");
        return accounts.saveAndFlush(account);
    }

    @Transactional
    public Account delete(long id) {
        Account account = editable(id);
        account.setStatus("DELETED");
        account.setDeletedOn(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")));
        return account;
    }

    @Transactional
    public void permanentlyDelete(long id) {
        Account account = lock(id);
        if (!"DELETED".equals(account.getStatus())) {
            throw new ResponseStatusException(FORBIDDEN, "Only DELETED profiles can be permanently deleted");
        }
        accounts.deleteStorageHistory(id);
        accounts.deleteStudyDates(id);
        accounts.deleteArchive(id);
        accounts.deleteWeeks(id);
        accounts.delete(account);
        accounts.flush();
    }
}
