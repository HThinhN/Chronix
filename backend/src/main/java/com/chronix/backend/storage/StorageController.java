package com.chronix.backend.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
public class StorageController {
    private final Ledger ledger;

    @GetMapping("/api/accounts/{id}/storage")
    public Ledger.Statement statement(@PathVariable long id) {
        return ledger.statement(id);
    }
}
