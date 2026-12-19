package com.chronix.backend.study;

import com.chronix.backend.study.entity.StudyDate;
import com.chronix.backend.study.entity.Ticket;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/accounts/{id}/dates")
@RequiredArgsConstructor
public class EntryController {
    private final Entries entries;

    public record DateInput(@NotNull LocalDate studyDate) {}

    public record TicketInput(@NotNull String name,
            @NotNull @Pattern(regexp = "[0-9]+([.,][0-9]{1,2})?") String hours) {
        public TicketInput {
            if (name != null) name = name.replaceAll("\\A[\\s\\p{Z}\\uFEFF]+|[\\s\\p{Z}\\uFEFF]+\\z", "");
        }

        BigDecimal amount() {
            BigDecimal value = new BigDecimal(hours.replace(',', '.'));
            if (name.isEmpty() || value.signum() <= 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name and positive hours required");
            }
            return value;
        }
    }

    @GetMapping
    public List<Entries.Day> list(@PathVariable long id, @RequestParam(required = false) Long weekId) {
        return entries.list(id, weekId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StudyDate create(@PathVariable long id, @RequestParam(required = false) Long weekId,
                            @Valid @RequestBody DateInput input) {
        return entries.create(id, weekId, input.studyDate());
    }

    @PutMapping("/{dateId}")
    public StudyDate rename(@PathVariable long id, @PathVariable long dateId,
                            @Valid @RequestBody DateInput input) {
        return entries.rename(id, dateId, input.studyDate());
    }

    @DeleteMapping("/{dateId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id, @PathVariable long dateId) {
        entries.removeDay(id, dateId);
    }

    @PostMapping("/{dateId}/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    public Ticket createTicket(@PathVariable long id, @PathVariable long dateId,
                               @Valid @RequestBody TicketInput input) {
        return entries.save(id, dateId, null, input.name(), input.amount());
    }

    @PutMapping("/{dateId}/tickets/{ticketId}")
    public Ticket editTicket(@PathVariable long id, @PathVariable long dateId, @PathVariable long ticketId,
                             @Valid @RequestBody TicketInput input) {
        return entries.save(id, dateId, ticketId, input.name(), input.amount());
    }

    @DeleteMapping("/{dateId}/tickets/{ticketId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTicket(@PathVariable long id, @PathVariable long dateId, @PathVariable long ticketId) {
        entries.removeTicket(id, dateId, ticketId);
    }
}
