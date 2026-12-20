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
    void registrationAcceptsFifteenCharactersAndRejectsSixteen() throws Exception {
        var repo = mock(AccountRepository.class);
        when(repo.saveAndFlush(any(Account.class))).thenAnswer(call -> call.getArgument(0));
        var mvc = MockMvcBuilders.standaloneSetup(new AccountController(new Accounts(repo))).build();
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"1234567890123456\"}")).andExpect(status().isBadRequest());
        verify(repo, never()).saveAndFlush(any(Account.class));
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\" 123456789012345 \"}")).andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("123456789012345"));
        String emoji = "\uD83D\uDE00";
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + emoji.repeat(15) + "\"}")).andExpect(status().isCreated());
        mvc.perform(post("/api/accounts").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"" + emoji.repeat(16) + "\"}")).andExpect(status().isBadRequest());
        verify(repo, times(2)).saveAndFlush(any(Account.class));
    }

    @Test
    void permanentDeleteRequiresDeletedAndUsesDependencyOrder() throws Exception {
        var repo = mock(AccountRepository.class);
        var mvc = MockMvcBuilders.standaloneSetup(new AccountController(new Accounts(repo))).build();
        var profile = new Account();
        when(repo.findOneById(1)).thenReturn(Optional.of(profile));
        for (String status : new String[]{"ACTIVE", "DEAD"}) {
            profile.setStatus(status);
            mvc.perform(delete("/api/accounts/1/permanent")).andExpect(status().isForbidden());
        }
        verify(repo, never()).deleteStorageHistory(anyLong());
        profile.setStatus("DELETED");
        mvc.perform(delete("/api/accounts/1/permanent")).andExpect(status().isNoContent());
        var order = inOrder(repo);
        order.verify(repo).deleteStorageHistory(1);
        order.verify(repo).deleteStudyDates(1);
        order.verify(repo).deleteArchive(1);
        order.verify(repo).deleteWeeks(1);
        order.verify(repo).delete(profile);
        order.verify(repo).flush();
        when(repo.findOneById(1)).thenReturn(Optional.empty());
        mvc.perform(delete("/api/accounts/1/permanent")).andExpect(status().isNotFound());
    }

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
