package com.chronix.backend.challenge;

import com.chronix.backend.challenge.entity.ChallengeWeek;
import com.chronix.backend.common.PeriodRange;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/accounts/{id}/weeks")
@RequiredArgsConstructor
public class WeekController {
    private final Weeks weeks;
    private final CloseWeek closeWeek;

    @PostMapping("/{weekId}/close")
    public CloseWeek.Result close(@PathVariable long id, @PathVariable long weekId) {
        return closeWeek.close(id, weekId);
    }

    @GetMapping
    public List<ChallengeWeek> list(@PathVariable long id) {
        return weeks.list(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ChallengeWeek create(@PathVariable long id, @Valid @RequestBody PeriodRange range) {
        return weeks.create(id, range);
    }

    @PutMapping("/{weekId}")
    public ChallengeWeek edit(@PathVariable long id, @PathVariable long weekId,
                              @Valid @RequestBody PeriodRange range) {
        return weeks.edit(id, weekId, range);
    }
}
