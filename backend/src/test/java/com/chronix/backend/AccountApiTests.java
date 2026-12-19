package com.chronix.backend;

import com.chronix.backend.account.AccountController;
import com.chronix.backend.account.Accounts;
import com.chronix.backend.account.entity.Account;
import com.chronix.backend.account.repository.AccountRepository;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.Optional;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class AccountApiTests {
    @Test
    void deletePreservesSelectionAndBlocksFurtherChanges() throws Exception {
        var repo = mock(AccountRepository.class);
        var mvc = MockMvcBuilders.standaloneSetup(new AccountController(new Accounts(repo))).build();
        var profile = new Account();
        profile.setStatus("ACTIVE");
        when(repo.findOneById(1)).thenReturn(Optional.of(profile));
        when(repo.findById(1L)).thenReturn(Optional.of(profile));
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"  \"}")).andExpect(status().isBadRequest());
        mvc.perform(delete("/api/accounts/1")).andExpect(status().isOk());
        mvc.perform(get("/api/accounts/1")).andExpect(jsonPath("$.status").value("DELETED"))
                .andExpect(jsonPath("$.deletedOn").exists());
        mvc.perform(delete("/api/accounts/1")).andExpect(status().isForbidden());
    }
}
