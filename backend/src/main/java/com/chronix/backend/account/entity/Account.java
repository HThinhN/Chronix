package com.chronix.backend.account.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.time.LocalDate;
import java.time.Instant;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "accounts")
public class Account {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Setter
    private String name;

    @Setter
    private String avatar;

    @Setter
    private String status;

    @Setter
    private LocalDate deletedOn;

    @org.hibernate.annotations.CreationTimestamp
    private Instant createdAt;
}
