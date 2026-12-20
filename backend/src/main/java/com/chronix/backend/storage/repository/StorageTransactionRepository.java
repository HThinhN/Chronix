package com.chronix.backend.storage.repository;

import com.chronix.backend.storage.entity.StorageTransaction;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StorageTransactionRepository extends JpaRepository<StorageTransaction, Long> {
    java.util.List<StorageTransaction> findByAccountIdOrderByIdDesc(long accountId);

    @org.springframework.data.jpa.repository.Query("""
            select coalesce(sum(t.amount), 0) from StorageTransaction t where t.accountId = :id
            """)
    java.math.BigDecimal balance(long id);
}
