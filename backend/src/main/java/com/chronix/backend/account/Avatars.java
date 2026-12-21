package com.chronix.backend.account;

import com.chronix.backend.account.repository.AvatarRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.springframework.http.HttpStatus.*;

@Service
@RequiredArgsConstructor
public class Avatars {
    private final Accounts accounts;
    private final AvatarRepository repository;

    @Transactional(readOnly = true, isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    public AvatarRepository.Image get(long id) {
        accounts.get(id);
        return repository.find(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "No portal avatar"));
    }

    @Transactional
    public void put(long id, MultipartFile file) {
        accounts.editable(id);
        repository.save(id, AvatarValidation.validate(file));
    }

    @Transactional
    public void remove(long id) {
        accounts.editable(id);
        repository.remove(id);
    }
}
