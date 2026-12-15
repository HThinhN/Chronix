package com.chronix.backend.storage.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import java.time.Instant;
import java.math.BigDecimal;

@Getter
@NoArgsConstructor
@Entity
@Table(name = "storage_transactions")
public class StorageTransaction {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Setter
    private Long accountId;

    @Setter
    private Long archiveId;

    @Setter
    private Long weekId;

    @Setter
    private String kind;

    @Setter
    @Column(precision = 18, scale = 2)
    private BigDecimal amount;

    @org.hibernate.annotations.CreationTimestamp
    private Instant createdAt;
}
