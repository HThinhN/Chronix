package com.chronix.backend;

import com.chronix.backend.account.Accounts;
import com.chronix.backend.account.entity.Account;
import com.chronix.backend.challenge.CloseWeek;
import com.chronix.backend.challenge.Weeks;
import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.storage.Ledger;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.math.BigDecimal;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class CloseApiTests {
    @ParameterizedTest
    @ValueSource(strings = {"-0.01", "0.00", "0.01"})
    void retryDoesNotChargeTwice(String amount) {
        var accounts = mock(Accounts.class);
        var weeks = mock(Weeks.class);
        var ledger = mock(Ledger.class);
        var profile = new Account();
        profile.setStatus("ACTIVE");
        var week = new ChallengeWeek();
        var balance = new BigDecimal(amount);
        when(accounts.lock(1)).thenReturn(profile);
        when(weeks.get(1, 2)).thenReturn(week);
        when(ledger.charge(1, 2)).thenReturn(balance);
        when(ledger.statement(1)).thenReturn(new Ledger.Statement(balance, List.of()));
        var service = new CloseWeek(accounts, weeks, ledger);
        assertTrue(service.close(1, 2).charged());
        assertTrue(week.isClosed());
        assertEquals(amount.startsWith("-") ? "DEAD" : "ACTIVE", profile.getStatus());
        assertFalse(service.close(1, 2).charged());
        verify(ledger, times(1)).charge(1, 2);
    }
}
