package com.chronix.backend.statistics;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class ReportController {
    private final Reports reports;

    @GetMapping("/api/ranking")
    public List<Reports.Rank> ranking() {
        return reports.ranking();
    }

    @GetMapping("/api/accounts/{id}/statistics")
    public Reports.Report statistics(@PathVariable long id) {
        return reports.report(id);
    }
}
