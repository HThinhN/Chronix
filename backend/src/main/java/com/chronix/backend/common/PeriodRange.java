package com.chronix.backend.common;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record PeriodRange(@NotNull LocalDate startDate, @NotNull LocalDate endDate) {}
