package com.chronix.backend.account.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.text.Normalizer;
import java.util.regex.Pattern;
import java.time.LocalDate;
import java.time.Instant;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "accounts")
public class Account {
    // JavaScript trim() also removes Unicode separators and the byte order mark.
    private static final Pattern NAME_EDGES =
            Pattern.compile("\\A[\\s\\p{Z}\\uFEFF]+|[\\s\\p{Z}\\uFEFF]+\\z");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;

    public void setName(String name) {
        String trimmed = name == null ? "" : NAME_EDGES.matcher(name).replaceAll("");
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Account name cannot be blank.");
        }
        this.name = Normalizer.normalize(trimmed, Normalizer.Form.NFC);
    }

    @Setter
    private String avatar;

    @Setter
    private String status;

    @Setter
    private LocalDate deletedOn;

    @org.hibernate.annotations.CreationTimestamp
    private Instant createdAt;
}
