package com.chronix.backend;

import com.chronix.backend.study.Entries;
import com.chronix.backend.study.EntryController;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.math.BigDecimal;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class EntryApiTests {
    @ParameterizedTest
    @ValueSource(strings = {"0", "-1", ".5", "1.234", "1,25", "1.25"})
    void validateHoursBeforeSaving(String hours) throws Exception {
        var entries = mock(Entries.class);
        var mvc = MockMvcBuilders.standaloneSetup(new EntryController(entries)).build();
        boolean valid = hours.endsWith("25");
        mvc.perform(post("/api/accounts/1/dates/2/tickets").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\" SQL \",\"hours\":\"" + hours + "\"}"))
                .andExpect(valid ? status().isCreated() : status().isBadRequest());
        if (valid) verify(entries).save(1, 2, null, "SQL", new BigDecimal("1.25"));
        else verifyNoInteractions(entries);
    }
}
