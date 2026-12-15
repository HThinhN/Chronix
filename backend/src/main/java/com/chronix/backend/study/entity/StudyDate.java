package com.chronix.backend.study.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.time.LocalDate;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "study_dates")
public class StudyDate {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Setter
    private Long archiveId;

    @Setter
    private Long weekId;

    @Setter
    private LocalDate studyDate;
}
