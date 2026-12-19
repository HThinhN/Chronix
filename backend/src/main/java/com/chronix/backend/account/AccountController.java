package com.chronix.backend.account;

import com.chronix.backend.account.entity.Account;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {
    private final Accounts accounts;

    public record Registration(String name, String avatar) {}

    @GetMapping
    public List<Account> list() {
        return accounts.list();
    }

    @GetMapping("/{id}")
    public Account select(@PathVariable long id) {
        return accounts.get(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Account register(@RequestBody Registration input) {
        return accounts.register(input.name(), input.avatar());
    }

    @DeleteMapping("/{id}")
    public Account delete(@PathVariable long id) {
        return accounts.delete(id);
    }

    @DeleteMapping("/{id}/permanent")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void permanentlyDelete(@PathVariable long id) {
        accounts.permanentlyDelete(id);
    }
}
