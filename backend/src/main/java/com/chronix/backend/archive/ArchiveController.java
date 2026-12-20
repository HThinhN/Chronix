package com.chronix.backend.archive;

import com.chronix.backend.archive.entity.Archive;
import com.chronix.backend.common.PeriodRange;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/accounts/{id}/archive")
@RequiredArgsConstructor
public class ArchiveController {
    private final Archives archives;

    @GetMapping
    public Archive get(@PathVariable long id) {
        return archives.get(id);
    }

    @PutMapping
    public Archive save(@PathVariable long id, @Valid @RequestBody PeriodRange range) {
        return archives.save(id, range);
    }

    @PostMapping("/complete")
    public Archive complete(@PathVariable long id) {
        return archives.complete(id);
    }
}
